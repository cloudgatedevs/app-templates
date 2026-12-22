import 'package:cloudgate_mobile/cloudgate_mobile.dart';
import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:material_ui/material_ui.dart';

import 'browser_stub.dart'
    if (dart.library.js_interop) 'browser_bridge.dart'
    as browser;

part 'browser_profile.dart';
part 'projects.dart';
part 'project_reminder.dart';

const appTitle = 'Flutter App';

void main() => runApp(
  kIsWeb
      ? BrowserStarterApp(
          call: browser.call,
          watchSession: browser.watchSession,
          openInbox: Uri.base.queryParameters['inbox'] == '1',
        )
      : const StarterApp(),
);

class StarterApp extends StatefulWidget {
  const StarterApp({
    super.key,
    this.account = 'starter-local',
    this.notifications,
    this.push,
    this.profile,
    this.showProfile = false,
  });
  // A signed-in host can inject its session-bound Cloudgate inbox. It owns
  // the controller and disposes it on sign-out.
  final String account;
  final CloudgateNotificationInbox? notifications;
  final CloudgatePush? push;
  final Widget? profile;
  final bool showProfile;

  @override
  State<StarterApp> createState() => _StarterAppState();
}

class _StarterAppState extends State<StarterApp> {
  ThemeMode mode = ThemeMode.system;
  late int tab = widget.profile != null && widget.showProfile ? 2 : 0;
  final messenger = GlobalKey<ScaffoldMessengerState>();
  // Replace these session-local examples with your own application data.
  final projects = [
    _Project('App design', Icons.palette_outlined, const Color(0xff7648c7)),
    _Project(
      'Website refresh',
      Icons.language_rounded,
      const Color(0xff0d769a),
    ),
    _Project(
      'Product launch',
      Icons.rocket_launch_outlined,
      const Color(0xffb65523),
      completed: true,
    ),
    _Project(
      'Customer feedback',
      Icons.forum_outlined,
      const Color(0xff197f68),
    ),
    _Project(
      'Team handbook',
      Icons.menu_book_rounded,
      const Color(0xffbd4866),
      completed: true,
    ),
    _Project(
      'Monthly report',
      Icons.bar_chart_rounded,
      const Color(0xff3664cf),
    ),
  ];

  ThemeData theme(Brightness brightness) {
    final dark = brightness == Brightness.dark;
    final theme = mobileTheme(brightness, accent: const Color(0xff83aefb));
    final background = dark ? const Color(0xff111622) : const Color(0xfff6f8fc);
    final colors = theme.colorScheme.copyWith(
      surface: background,
      onSurface: dark ? const Color(0xfff3f6ff) : const Color(0xff172342),
      primary: dark ? const Color(0xffc2cdff) : const Color(0xff2944ab),
      secondaryContainer: dark
          ? const Color(0xff293664)
          : const Color(0xffdfe8fe),
      outlineVariant: dark ? const Color(0xff343d54) : const Color(0xffe1e6f0),
    );
    return theme.copyWith(
      colorScheme: colors,
      scaffoldBackgroundColor: background,
      appBarTheme: AppBarTheme(
        backgroundColor: background,
        foregroundColor: colors.onSurface,
        centerTitle: false,
        scrolledUnderElevation: 0,
        titleTextStyle: theme.textTheme.titleLarge?.copyWith(
          color: colors.onSurface,
          fontWeight: FontWeight.w700,
        ),
      ),
    );
  }

  late DeviceReminders reminders = _device();

  DeviceReminders _device() => DeviceReminders(
    account: widget.account,
    title: 'Project reminder',
    body: 'Open the app to review your projects.',
    onWebDue: (_) => messenger.currentState?.showSnackBar(
      const SnackBar(content: Text('Project reminder')),
    ),
  );

  @override
  void initState() {
    super.initState();
    widget.notifications?.start();
    widget.push?.start();
  }

  @override
  void didUpdateWidget(StarterApp oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.account != oldWidget.account) {
      reminders.dispose();
      reminders = _device();
    }
    if (widget.notifications != oldWidget.notifications) {
      widget.notifications?.start();
    }
    if (widget.push != oldWidget.push) {
      widget.push?.start();
    }
  }

  @override
  void dispose() {
    reminders.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: appTitle,
      scaffoldMessengerKey: messenger,
      debugShowCheckedModeBanner: false,
      themeMode: mode,
      theme: theme(Brightness.light),
      darkTheme: theme(Brightness.dark),
      home: MobileShell(
        index: tab,
        maxWidth: tab == 2 ? 640 : 1080,
        onSelect: (next) => setState(() => tab = next),
        tabs: [
          MobileTab(
            'Home',
            Icons.home_outlined,
            _Dashboard(
              projects: projects,
              onChange: () => setState(() {}),
              reminders: reminders,
              inbox: widget.notifications,
              push: widget.push,
              onTheme: (next) => setState(() => mode = next),
            ),
          ),
          MobileTab(
            'Saved',
            Icons.bookmark_outline,
            _Dashboard(
              projects: projects,
              onChange: () => setState(() {}),
              savedOnly: true,
            ),
          ),
          if (widget.profile != null)
            MobileTab('Profile', Icons.person_outline_rounded, widget.profile!),
        ],
      ),
    );
  }
}
