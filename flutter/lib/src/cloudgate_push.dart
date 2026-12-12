import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

import 'device_reminders.dart';
import 'notification_inbox.dart';

typedef _Fields = Map<String, dynamic>;

/// Own one controller for the active signed-in account. Call [disable] before
/// explicitly signing out, then [dispose] when the session ends.
class CloudgatePush extends ChangeNotifier {
  CloudgatePush({
    required DeviceReminders reminders,
    required NotificationPost post,
  }) : _reminders = reminders,
       _post = post;

  CloudgatePush.idp({
    required DeviceReminders reminders,
    required NotificationPost post,
    bool production = false,
  }) : this(
         reminders: reminders,
         post: (route, fields) => post(route, {
           ...fields,
           'environment': production ? 'prod' : 'sbx',
         }),
       );

  static const channel = MethodChannel('cloudgate_mobile/push');
  static const _timeout = Duration(seconds: 20);
  final DeviceReminders _reminders;
  final NotificationPost _post;
  AppLifecycleListener? _listener;
  _Fields? _app;
  String? _token;
  Future<_Fields>? _registration;
  Future<bool>? _stopping;
  int _revision = 0;
  bool _disposed = false, _optedOut = false, _pending = false;
  bool _configured = false, _enabled = false, _busy = false, _failed = false;
  bool _subscribed = false, _retryRemoval = false;

  bool get supported =>
      !kIsWeb &&
      (defaultTargetPlatform == TargetPlatform.android ||
          defaultTargetPlatform == TargetPlatform.iOS);
  bool get configured => _configured;
  bool get enabled => _enabled;
  bool get subscribed => _subscribed;
  bool get retryRemoval => _retryRemoval;
  bool get busy => _busy;
  bool get failed => _failed;

  Future<T?> _native<T>(String method) => channel
      .invokeMethod<T>(method, {'account': _reminders.account})
      .timeout(_timeout);

  Future<_Fields> _send(String op, _Fields app, [String? token]) => _post(
    'notifications/push/$op',
    {...app, if (token != null) 'token': token},
  ).timeout(_timeout);

  Future<({_Fields app, bool configured, bool enabled, bool allowed})>
  _status() async {
    final raw = await _native<Map>('status');
    final platform = raw?['platform'];
    final appId = raw?['appId'];
    if (raw == null ||
        (platform != 'android' && platform != 'ios') ||
        appId is! String ||
        appId.trim().isEmpty) {
      throw const FormatException('Invalid push configuration');
    }
    return (
      app: {'platform': platform, 'appId': appId},
      configured: raw['configured'] as bool,
      enabled: raw['enabled'] as bool,
      allowed: raw['allowed'] as bool,
    );
  }

  /// Checks the current opt-in without requesting notification permission.
  Future<void> start() async {
    if (_disposed || !supported || _listener != null) return;
    _listener = AppLifecycleListener(onResume: () => unawaited(refresh()));
    channel.setMethodCallHandler((call) async {
      if (call.method == 'tokenChanged') await refresh();
    });
    await refresh();
  }

  Future<void> refresh() async {
    if (_disposed || !supported || _stopping != null) return;
    if (_busy) {
      _pending = true;
      return;
    }
    await _sync(prompt: false);
  }

  /// Only call in response to a user gesture after [start] has finished.
  Future<bool> enable() async {
    if (_disposed || !supported || !_configured || _busy || _retryRemoval)
      return false;
    if (_enabled && !_failed) return true;
    return _sync(prompt: true);
  }

  Future<bool> _sync({required bool prompt}) async {
    final revision = _revision;
    bool current() => !_disposed && revision == _revision;
    _busy = true;
    _failed = false;
    notifyListeners();
    var activating = false;
    try {
      if (!current()) return false;
      if (prompt) {
        final allowed = await _reminders.requestPermission();
        if (!current()) return false;
        if (!allowed) {
          _enabled = false;
          _failed = true;
          return false;
        }
        _optedOut = false;
        activating = true;
      } else {
        final status = await _status();
        if (!current()) return false;
        _app = status.app;
        // An existing device opt-in must remain switchable off during an outage.
        _subscribed = status.enabled && !_optedOut;
        _enabled = _subscribed && status.allowed;
        final configured =
            status.configured &&
            (await _send('status', status.app))['configured'] as bool;
        if (!current()) return false;
        _configured = configured;
        if (!configured || !_enabled) return true;
      }
      final token = await _native<String>(prompt ? 'enable' : 'token');
      if (!current()) return false;
      if (token == null || token.trim().isEmpty) throw const FormatException();
      _token = token;
      final registration = _registration = _send('register', _app!, token);
      try {
        final reply = await registration;
        if (!current()) return false;
        if (reply['registered'] != true) throw const FormatException();
        _subscribed = true;
        _enabled = true;
        return true;
      } finally {
        if (identical(_registration, registration)) _registration = null;
      }
    } catch (_) {
      if (!current()) return false;
      _failed = true;
      if (activating) {
        // A failed first opt-in must not silently activate on a later resume.
        _enabled = false;
        _optedOut = true;
        _subscribed = false;
        _retryRemoval = !await _localDisable();
      }
      return false;
    } finally {
      if (current()) {
        final retry = _pending && !_failed;
        _pending = false;
        _busy = false;
        notifyListeners();
        if (retry) unawaited(refresh());
      }
    }
  }

  Future<bool> _localDisable() async {
    try {
      return await _native<bool>('disable') == true;
    } catch (_) {
      return false;
    }
  }

  /// Overrides an in-flight prompt, token fetch or registration. The native
  /// switch is turned off even if the network is unavailable.
  Future<bool> disable() {
    if (_disposed) return Future.value(false);
    if (!supported) return Future.value(true);
    return _stopping ??= _stop().whenComplete(() => _stopping = null);
  }

  Future<bool> _stop() async {
    _revision++;
    _pending = false;
    _busy = true;
    _enabled = false;
    _subscribed = false;
    _failed = false;
    _optedOut = true;
    notifyListeners();
    final registering = _registration;
    var token = _token;
    var app = _app;
    var ok = true;
    try {
      app ??= (await _status()).app;
      token ??= await _native<String>('token');
    } catch (_) {
      ok = false;
    }
    final off = _localDisable();
    // Never let a slow server-side registration land after unregistration.
    try {
      await registering;
    } catch (_) {
      // Still attempt to unregister if the register response was lost.
    }
    if (app != null && token != null && token.isNotEmpty) {
      try {
        final reply = await _send('unregister', app, token);
        ok = ok && reply['unregistered'] == true;
      } catch (_) {
        ok = false;
      }
    }
    ok = await off && ok;
    if (!_disposed) {
      // A failed remote opt-out can be retried even after the device deletes its token.
      _token = ok ? null : token;
      _retryRemoval = !ok;
      _busy = false;
      _failed = !ok;
      notifyListeners();
    }
    return ok;
  }

  /// Automatic session expiry detaches listeners without revoking user consent.
  @override
  void dispose() {
    _disposed = true;
    _revision++;
    _token = null;
    if (_listener != null) {
      channel.setMethodCallHandler(null);
      _listener!.dispose();
    }
    super.dispose();
  }
}
