part of 'main.dart';

/// The browser SDK retains the tokens. Dart receives a display profile and
/// scopes every authenticated request to the account that created the view.
class BrowserStarterApp extends StatefulWidget {
  const BrowserStarterApp({
    super.key,
    required this.call,
    this.watchSession,
    this.openInbox = false,
  });

  final NotificationPost call;
  final VoidCallback Function(VoidCallback)? watchSession;
  final bool openInbox;

  @override
  State<BrowserStarterApp> createState() => _BrowserStarterAppState();
}

class _BrowserStarterAppState extends State<BrowserStarterApp> {
  late final AppLifecycleListener lifecycle;
  VoidCallback? stopWatching;
  CloudgateNotificationInbox? inbox;
  int revision = 0;
  late bool showProfile = widget.openInbox;
  bool configured = false, checking = true, busy = false;
  Map<String, dynamic>? user;
  String? error;
  String? get userId => user?['id'] as String?;

  @override
  void initState() {
    super.initState();
    lifecycle = AppLifecycleListener(onResume: _check);
    stopWatching = widget.watchSession?.call(_check);
    _check();
  }

  @override
  void dispose() {
    revision++;
    stopWatching?.call();
    lifecycle.dispose();
    inbox?.dispose();
    super.dispose();
  }

  Future<void> _check() async {
    final ticket = ++revision;
    try {
      final session = await widget.call('session', {});
      if (!mounted || ticket != revision) return;
      final profile = session['user'] as Map<String, dynamic>?;
      final id = profile?['id'] as String?;
      if (profile != null && (id == null || id.isEmpty)) {
        throw const FormatException('Missing account identifier');
      }
      _replaceAccount(profile);
      setState(() {
        configured = session['configured'] == true;
        checking = false;
        error = null;
      });
    } catch (_) {
      if (!mounted || ticket != revision) return;
      // Do not leave private content on screen for an unverified session.
      _replaceAccount(null);
      setState(() {
        checking = false;
        error = 'Couldn’t check your session. Please try again.';
      });
    }
  }

  void _replaceAccount(Map<String, dynamic>? profile) {
    final id = profile?['id'] as String?;
    final previous = userId;
    user = profile;
    if (previous == id) return;
    inbox?.dispose();
    inbox = null;
    if (id == null) return;
    // The SDK selects the tenant and environment. The shared Flutter inbox
    // refreshes while active, including when the browser tab regains focus.
    inbox = CloudgateNotificationInbox(
      live: false,
      post: (route, fields) {
        final operation = switch (route) {
          'notifications/unread-count' => 'unreadCount',
          'notifications/list' => 'list',
          'notifications/read' => 'read',
          'notifications/read-all' => 'readAll',
          _ => throw UnsupportedError(route),
        };
        return widget.call(operation, {...fields, 'userId': id});
      },
    );
  }

  Future<void> _authenticate() async {
    if (busy) return;
    final id = userId;
    setState(() {
      busy = true;
      showProfile = true;
      error = null;
    });
    try {
      if (id == null) {
        await widget.call('signIn', {});
      } else {
        await widget.call('signOut', {'userId': id});
      }
      if (mounted) await _check();
    } catch (_) {
      if (mounted) setState(() => error = 'Couldn’t update your session.');
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final id = userId;
    return StarterApp(
      // Replacing the app also removes any inbox route for the old user.
      key: ValueKey(id),
      account: id ?? 'starter-local',
      notifications: inbox,
      showProfile: showProfile,
      profile: _BrowserProfile(
        call: widget.call,
        user: user,
        inbox: inbox,
        openInbox: widget.openInbox,
        checking: checking,
        configured: configured,
        onAuth: busy ? null : _authenticate,
        retry: _check,
        error: error,
      ),
    );
  }
}

class _BrowserProfile extends StatefulWidget {
  const _BrowserProfile({
    required this.call,
    required this.user,
    required this.inbox,
    required this.openInbox,
    required this.checking,
    required this.configured,
    required this.onAuth,
    required this.retry,
    required this.error,
  });

  final NotificationPost call;
  final Map<String, dynamic>? user;
  final CloudgateNotificationInbox? inbox;
  final bool openInbox, checking, configured;
  final VoidCallback? onAuth;
  final VoidCallback retry;
  final String? error;

  @override
  State<_BrowserProfile> createState() => _BrowserProfileState();
}

class _BrowserProfileState extends State<_BrowserProfile> {
  Map<String, dynamic>? alerts;
  bool changing = false;

  @override
  void initState() {
    super.initState();
    if (widget.inbox != null) {
      _push('pushStatus');
      if (widget.openInbox) {
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (mounted) _open();
        });
      }
    }
  }

  void _open() {
    final inbox = widget.inbox;
    if (inbox != null) {
      openPage<void>(context, (_) => CloudgateNotificationsPage(inbox: inbox));
    }
  }

  Future<void> _push(String operation) async {
    if (changing) return;
    setState(() => changing = true);
    try {
      final result = await widget.call(operation, {
        'userId': widget.user!['id'],
      });
      if (mounted) alerts = result;
    } catch (_) {
      if (mounted) {
        alerts = {
          'retry': true,
          'message': 'Couldn’t update browser alerts. Check your connection and browser settings.',
        };
      }
    } finally {
      if (mounted) setState(() => changing = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final inbox = widget.inbox;
    final enabled = alerts?['enabled'] == true;
    final name = (widget.user?['name'] as String?)?.trim() ?? '';
    final email = (widget.user?['email'] as String?)?.trim() ?? '';
    return Scaffold(
      appBar: AppBar(title: const Text('Profile')),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.fromLTRB(20, 16, 20, 32),
          children: [
            if (widget.checking)
              const LinearProgressIndicator()
            else if (inbox != null) ...[
              Text(
                name.isEmpty ? 'Your account' : name,
                style: Theme.of(context).textTheme.headlineSmall,
              ),
              if (email.isNotEmpty) Text(email),
              const SizedBox(height: 20),
              ListenableBuilder(
                listenable: inbox,
                builder: (context, _) => FilledButton.icon(
                  icon: const Icon(Icons.inbox_outlined),
                  label: Text(
                    (inbox.unread ?? 0) == 0
                        ? 'Open inbox'
                        : 'Open inbox (${inbox.unread} unread)',
                  ),
                  onPressed: _open,
                ),
              ),
              const Divider(height: 42),
              Text(
                'Browser alerts',
                style: Theme.of(context).textTheme.titleLarge,
              ),
              const SizedBox(height: 8),
              Text(
                alerts?['message'] as String? ??
                    (alerts == null
                        ? 'Checking availability…'
                        : enabled
                        ? 'Alerts are on for this browser. Signing out turns them off.'
                        : 'Get an alert when a message arrives. Message details stay in your inbox.'),
              ),
              const SizedBox(height: 12),
              if (alerts?['retry'] == true)
                OutlinedButton(
                  onPressed: changing ? null : () => _push('pushStatus'),
                  child: const Text('Retry browser alerts'),
                ),
              if (enabled || alerts?['available'] == true)
                OutlinedButton(
                  onPressed: changing || widget.onAuth == null
                      ? null
                      : () => _push(enabled ? 'disablePush' : 'enablePush'),
                  child: Text(enabled ? 'Turn off alerts' : 'Turn on alerts'),
                ),
              const Divider(height: 42),
              TextButton(
                onPressed: widget.onAuth,
                child: const Text('Sign out'),
              ),
            ] else if (widget.configured) ...[
              Text(
                'Your inbox',
                style: Theme.of(context).textTheme.headlineSmall,
              ),
              const SizedBox(height: 10),
              const Text(
                'Sign in to read your Cloudgate notifications and manage alerts on this browser.',
              ),
              const SizedBox(height: 20),
              FilledButton(
                onPressed: widget.onAuth,
                child: const Text('Sign in'),
              ),
            ] else if (widget.error == null) ...[
              Text(appTitle, style: Theme.of(context).textTheme.headlineSmall),
              const SizedBox(height: 10),
              const Text(
                'Try the project dashboard without signing in. Connect this app to Cloudgate to enable the inbox and browser alerts.',
              ),
            ],
            if (widget.error != null) ...[
              Semantics(liveRegion: true, child: Text(widget.error!)),
              TextButton(onPressed: widget.retry, child: const Text('Retry')),
            ],
          ],
        ),
      ),
    );
  }
}
