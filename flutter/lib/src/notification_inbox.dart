import 'dart:async';

import 'package:flutter/widgets.dart';

/// Caller supplies an authenticated POST function scoped to one IdP session.
/// Only fixed notification operations are used. Never supply admin credentials.
typedef NotificationPost = Future<Map<String, dynamic>> Function(
  String route,
  Map<String, dynamic> fields,
);

class CloudgateNotice {
  const CloudgateNotice({
    required this.id,
    required this.title,
    required this.body,
    required this.style,
    required this.created,
    required this.isRead,
    this.actionLabel,
    this.actionUrl,
  });
  final String id, title, body, style;
  final DateTime created;
  final bool isRead;
  final String? actionLabel, actionUrl;

  factory CloudgateNotice.decode(Map<String, dynamic> m) => CloudgateNotice(
    id: m['id'] as String,
    title: m['title'] as String,
    body: m['body'] as String,
    style: m['style'] as String? ?? 'info',
    created: DateTime.parse(m['creationTime']).toLocal(),
    isRead: m['isRead'] as bool,
    actionUrl: m['actionUrl'] as String?,
    actionLabel: m['actionLabel'] as String?,
  );
}

/// In-memory view of a single Cloudgate IdP inbox, shared across apps for
/// the same tenant, environment and user. Dispose when the session ends.
class CloudgateNotificationInbox extends ChangeNotifier {
  /// Connect through the included session broker. The server fixes the
  /// environment and translates Cloudgate WebSocket events into long polls.
  CloudgateNotificationInbox({required NotificationPost post, this.live = true})
    : _post = post;

  /// For a direct IdP integration, [post] is rooted at /api/idp/{tenant}/
  /// and authenticates using the current user. No relay is required.
  CloudgateNotificationInbox.idp({
    required NotificationPost post,
    bool production = false,
  }) : live = false,
       _post = ((route, fields) => post(route, {
         ...fields,
         'environment': production ? 'prod' : 'sbx',
       }));

  final NotificationPost _post;
  final bool live;
  static const _pageSize = 25;
  AppLifecycleListener? _listener;
  Timer? _timer;
  bool _disposed = false,
      _active = false,
      _open = false,
      _loading = false,
      _writing = false;
  bool _failed = false,
      _unreadOnly = false,
      _listening = false,
      _pendingRefresh = false;
  int _total = 0,
      _offset = 0,
      _cursor = 0,
      _request = 0,
      _cycle = 0,
      _errors = 0;
  int? _unread;
  List<CloudgateNotice> _items = const [];

  List<CloudgateNotice> get items => _items;
  int? get unread => _unread;
  bool get loading => _loading;
  bool get saving => _writing;
  bool get failed => _failed;
  bool get unreadOnly => _unreadOnly;
  bool get hasMore => _offset < _total;

  /// Start after authentication. Only the unread count is fetched until
  /// the user opens the inbox. Pausing the app stops new network requests.
  void start() {
    if (_disposed || _listener != null) return;
    _listener = AppLifecycleListener(
      onStateChange: (state) {
        if (state == AppLifecycleState.resumed) {
          _resume();
        } else if (state != AppLifecycleState.inactive) {
          _active = false;
          _timer?.cancel();
          _cycle++;
        }
      },
    );
    final state = WidgetsBinding.instance.lifecycleState;
    if (state == null ||
        state == AppLifecycleState.resumed ||
        state == AppLifecycleState.inactive)
      _resume();
  }

  void _resume() {
    if (_active || _disposed) return;
    _active = true;
    _errors = 0;
    unawaited(refresh());
    _schedule(Duration.zero);
  }

  void _schedule(Duration delay) {
    if (_disposed || !_active || _listening) return;
    _timer?.cancel();
    _timer = Timer(live ? delay : const Duration(seconds: 45), _watch);
  }

  Future<void> _watch() async {
    if (!_active || _disposed || _listening) return;
    final cycle = _cycle;
    _listening = true;
    var delay = const Duration(milliseconds: 400);
    try {
      if (live) {
        final result = await _post('notifications/changes', {
          'cursor': _cursor,
        }).timeout(const Duration(seconds: 30));
        if (_disposed || !_active || cycle != _cycle) return;
        final cursor = result['cursor'] as int;
        if (cursor < 0)
          throw const FormatException('Invalid notification cursor');
        if (cursor != _cursor) {
          _cursor = cursor;
          await refresh();
        }
        _errors = 0;
      } else {
        await refresh();
      }
    } catch (_) {
      if (_disposed || !_active || cycle != _cycle) return;
      // WebSockets may be unavailable even when the inbox API is healthy.
      // Poll the count on reconnect attempts, never loop on a failed socket.
      _errors = (_errors + 1).clamp(1, 4);
      delay = Duration(seconds: 5 * (1 << _errors));
      await refresh();
    } finally {
      _listening = false;
      _schedule(cycle == _cycle ? delay : Duration.zero);
    }
  }

  Future<void> open() async {
    if (_disposed) return;
    _open = true;
    _unreadOnly = false;
    await refresh();
  }

  void close() {
    if (_disposed) return;
    _open = false;
    _items = const [];
    _request++;
    _loading = false;
    _total = _offset = 0;
    _pendingRefresh = false;
  }

  Future<void> filter(bool unreadOnly) async {
    if (_disposed || !_open || _unreadOnly == unreadOnly) return;
    _unreadOnly = unreadOnly;
    _items = const [];
    _total = _offset = 0;
    await refresh();
  }

  Future<void> refresh({bool more = false}) async {
    if (_disposed || (more && (!_open || _loading || !hasMore))) return;
    if (_writing) {
      _pendingRefresh = true;
      return;
    }
    final ticket = ++_request;
    final view = _open;
    final skip = more ? _offset : 0;
    final filtered = _unreadOnly;
    _loading = true;
    _failed = false;
    notifyListeners();
    try {
      final responses = await Future.wait([
        _post('notifications/unread-count', {}),
        if (view)
          _post('notifications/list', {
            'skip': skip,
            'take': _pageSize,
            'unreadOnly': filtered,
          }),
      ]).timeout(const Duration(seconds: 30));
      if (_disposed || ticket != _request) return;
      final unread = responses.first['unreadCount'] as int;
      if (unread < 0) throw const FormatException('Invalid count');
      if (view) {
        final page = responses.last;
        final batch = (page['items'] as List)
            .map((v) => CloudgateNotice.decode(v))
            .toList();
        final total = page['totalCount'] as int;
        final all = {
          if (more)
            for (final item in _items) item.id: item,
          for (final item in batch) item.id: item,
        };
        _items = List.unmodifiable(all.values);
        _offset = skip + batch.length;
        _total = batch.isEmpty ? _offset : total;
      }
      _unread = unread;
    } catch (_) {
      if (!_disposed && ticket == _request) _failed = true;
    } finally {
      if (!_disposed && ticket == _request) {
        _loading = false;
        notifyListeners();
      }
    }
  }

  Future<bool> markRead(CloudgateNotice item) async {
    if (!_open || !_items.contains(item) || item.isRead) return false;
    return _mark(item.id);
  }

  /// Affects every notification for this user in this tenant/environment.
  /// The included page requests confirmation before calling this.
  Future<bool> markAllRead() async =>
      _open && (_unread ?? 0) > 0 && await _mark(null);

  Future<bool> _mark(String? id) async {
    if (_disposed || _writing) return false;
    _writing = true;
    _request++;
    _loading = false;
    notifyListeners();
    bool ok = false;
    try {
      final result =
          await (id == null
                  ? _post('notifications/read-all', {})
                  : _post('notifications/read', {'id': id}))
              .timeout(const Duration(seconds: 30));
      ok = id == null ? result['updatedCount'] is int : result['read'] == true;
    } catch (_) {
      ok = false;
    } finally {
      _writing = false;
    }
    if (_disposed) return false;
    final needsRefresh = _pendingRefresh;
    _pendingRefresh = false;
    if (ok || needsRefresh) {
      await refresh();
    } else {
      notifyListeners();
    }
    return ok;
  }

  @override
  void dispose() {
    _disposed = true;
    _active = false;
    _timer?.cancel();
    _listener?.dispose();
    _items = const [];
    _unread = null;
    super.dispose();
  }
}
