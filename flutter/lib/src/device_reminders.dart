import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';

import 'web_alerts_stub.dart'
    if (dart.library.js_interop) 'web_alerts.dart'
    as web;

/// One instance per signed-in account. Never place documents, identities or
/// message contents in the public lock-screen copy.
class DeviceReminders {
  DeviceReminders({
    required this.account,
    this.title = 'Reminder',
    this.body = 'Open the app to review.',
    this.onWebDue,
  }) {
    if (account.trim().isEmpty) throw ArgumentError('Missing account scope');
  }

  static const channel = MethodChannel('cloudgate_mobile/notifications');
  final String account, title, body;
  final void Function(List<int> ids)? onWebDue;
  bool _closed = false;
  Timer? _wake;
  final Map<int, DateTime> _pending = {};

  Future<bool> _call(String method, [Map<String, Object>? args]) async {
    if (_closed) return false;
    try {
      return await channel.invokeMethod<bool>(method, args) == true;
    } on PlatformException {
      return false;
    } on MissingPluginException {
      return false;
    }
  }

  /// Checking access never triggers an OS permission prompt.
  Future<bool> enabled() async =>
      kIsWeb ? !_closed && web.enabled() : _call('status');

  /// Invoke only from an explicit user gesture.
  Future<bool> requestPermission() async => kIsWeb
      ? !_closed && await web.requestPermission()
      : _call('requestNotifications');

  /// Uses the existing permission. On the web in-app delivery is available
  /// while this page stays open, even without browser alert permission.
  Future<bool> schedule(int id, DateTime at) async {
    if (_closed || id <= 0 || !at.isAfter(DateTime.now())) return false;
    if (kIsWeb) {
      _pending[id] = at;
      _arm();
      return true;
    }
    return _call('remind', {
      'account': account,
      'id': id,
      'at': at.millisecondsSinceEpoch,
      'title': title,
      'body': body,
    });
  }

  /// Rehydrate deadlines from the app's own storage on web page load.
  /// Native schedules are maintained independently by the operating system.
  void restoreWeb(Map<int, DateTime> deadlines) {
    if (_closed || !kIsWeb) return;
    _pending
      ..clear()
      ..addAll(deadlines);
    _arm();
  }

  Future<bool> cancel(int id) async {
    if (_closed || id <= 0) return false;
    if (!kIsWeb) return _call('cancelReminder', {'account': account, 'id': id});
    _pending.remove(id);
    _arm();
    return true;
  }

  Future<bool> cancelAll() async {
    if (_closed) return false;
    if (!kIsWeb) return _call('cancelAll', {'account': account});
    _pending.clear();
    _wake?.cancel();
    return true;
  }

  void _arm() {
    _wake?.cancel();
    if (_closed || _pending.isEmpty) return;
    final first = _pending.values.reduce((a, b) => a.isBefore(b) ? a : b);
    final delay = first.difference(DateTime.now());
    // Bound the wake time to account for system clock changes and browser sleep.
    _wake = Timer(
      delay > const Duration(minutes: 1) ? const Duration(minutes: 1) : delay,
      () {
        final now = DateTime.now();
        final due = _pending.keys
            .where((id) => !_pending[id]!.isAfter(now))
            .toList();
        for (final id in due) {
          _pending.remove(id);
        }
        _arm();
        if (_closed || due.isEmpty) return;
        web.present(title, body);
        onWebDue?.call(due);
      },
    );
  }

  /// Does not cancel previously requested native reminders.
  void dispose() {
    _closed = true;
    _wake?.cancel();
    _pending.clear();
  }
}
