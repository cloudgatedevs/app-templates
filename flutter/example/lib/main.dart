import 'package:cloudgate_mobile/cloudgate_mobile.dart';
import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:material_ui/material_ui.dart';

import 'browser_stub.dart'
    if (dart.library.js_interop) 'browser_bridge.dart'
    as browser;

part 'browser_profile.dart';

void main() => runApp(
  kIsWeb
      ? BrowserFieldNotes(
          call: browser.call,
          watchSession: browser.watchSession,
          openInbox: Uri.base.queryParameters['inbox'] == '1',
        )
      : const FieldNotes(),
);

class FieldNotes extends StatefulWidget {
  const FieldNotes({
    super.key,
    this.account = 'field-notes-local',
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
  State<FieldNotes> createState() => _FieldNotesState();
}

class _FieldNotesState extends State<FieldNotes> {
  ThemeMode mode = ThemeMode.system;
  late int tab = widget.profile != null && widget.showProfile ? 2 : 0;
  final messenger = GlobalKey<ScaffoldMessengerState>();
  final saved = ValueNotifier<Set<_Note>>({});
  late DeviceReminders reminders = _device();

  DeviceReminders _device() => DeviceReminders(
    account: widget.account,
    title: 'Time to read',
    body: 'Open Field notes to continue.',
    onWebDue: (_) => messenger.currentState?.showSnackBar(
      const SnackBar(content: Text('Time to read')),
    ),
  );

  @override
  void initState() {
    super.initState();
    widget.notifications?.start();
    widget.push?.start();
  }

  @override
  void didUpdateWidget(FieldNotes oldWidget) {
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
    saved.dispose();
    reminders.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Field notes',
      scaffoldMessengerKey: messenger,
      debugShowCheckedModeBanner: false,
      themeMode: mode,
      theme: mobileTheme(Brightness.light),
      darkTheme: mobileTheme(Brightness.dark),
      home: MobileShell(
        index: tab,
        maxWidth: widget.profile == null || tab == 2 ? 640 : 1080,
        onSelect: (next) => setState(() => tab = next),
        tabs: [
          MobileTab(
            'Explore',
            Icons.explore_outlined,
            _Shelf(
              saved: saved,
              reminders: reminders,
              inbox: widget.notifications,
              push: widget.push,
              onTheme: (next) => setState(() => mode = next),
            ),
          ),
          MobileTab(
            'Saved',
            Icons.bookmark_outline,
            _Shelf(saved: saved, savedOnly: true),
          ),
          if (widget.profile != null)
            MobileTab('Profile', Icons.person_outline_rounded, widget.profile!),
        ],
      ),
    );
  }
}

typedef _Note = ({
  String title,
  String time,
  String body,
  Color sky,
  Color hills,
});
typedef _Bookmarks = ValueNotifier<Set<_Note>>;

const List<_Note> _notes = [
  (
    title: 'First light',
    time: '10 MIN WALK',
    body: 'Take a short walk while the shadows are still long. Leave your headphones at home.\n\nChoose a familiar corner and pause. Find a detail that will change by midday, then return later to see how it shifted.',
    sky: Color(0xffffd48a),
    hills: Color(0xffae472d),
  ),
  (
    title: 'The quiet hour',
    time: '5 MIN PAUSE',
    body: 'Sit by an open window and close your eyes. Listen for the furthest sound you can hear.\n\nGradually bring your attention closer until you can hear the smallest sounds in the room.',
    sky: Color(0xffd8e5df),
    hills: Color(0xff326461),
  ),
  (
    title: 'A study in colour',
    time: '15 MIN SKETCH',
    body: 'Pick one colour on the horizon. Using a pencil or a brush, collect five shades of it on a single page.\n\nUnder each swatch, write where you found it. Keep the page as a portrait of the afternoon.',
    sky: Color(0xffffc8b6),
    hills: Color(0xff664065),
  ),
];

class _Shelf extends StatelessWidget {
  const _Shelf({
    required this.saved,
    this.savedOnly = false,
    this.onTheme,
    this.reminders,
    this.inbox,
    this.push,
  });

  final _Bookmarks saved;
  final DeviceReminders? reminders;
  final CloudgateNotificationInbox? inbox;
  final CloudgatePush? push;
  final bool savedOnly;
  final ValueChanged<ThemeMode>? onTheme;

  @override
  Widget build(BuildContext context) {
    final dark = Theme.of(context).brightness == Brightness.dark;
    return Scaffold(
      appBar: AppBar(
        title: FittedBox(
          fit: BoxFit.scaleDown,
          child: Text(savedOnly ? 'Bookmarks' : 'Field notes'),
        ),
        actions: [
          if (inbox != null)
            CloudgateNotificationBell(
              inbox: inbox!,
              reminders: reminders,
              push: push,
            ),
          if (reminders != null)
            IconButton(
              tooltip: 'Reading reminder',
              icon: Icon(
                inbox == null
                    ? Icons.notifications_none_rounded
                    : Icons.alarm_outlined,
              ),
              onPressed: () =>
                  openPage<void>(context, (_) => _ReminderPage(reminders!)),
            ),
          if (onTheme != null)
            IconButton(
              tooltip: dark ? 'Use light theme' : 'Use dark theme',
              icon: Icon(
                dark ? Icons.light_mode_outlined : Icons.dark_mode_outlined,
              ),
              onPressed: () =>
                  onTheme!(dark ? ThemeMode.light : ThemeMode.dark),
            ),
          const SizedBox(width: 8),
        ],
      ),
      body: ValueListenableBuilder(
        valueListenable: saved,
        builder: (context, bookmarks, _) {
          final notes = savedOnly
              ? _notes.where(bookmarks.contains).toList()
              : _notes;
          if (notes.isEmpty) {
            return Center(
              child: Padding(
                padding: const EdgeInsets.all(28),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(Icons.bookmark_add_outlined, size: 38),
                    const SizedBox(height: 14),
                    Text(
                      'Save a note for later',
                      textAlign: TextAlign.center,
                      style: editorial(26),
                    ),
                    const SizedBox(height: 8),
                    const Text(
                      'Tap a bookmark in Explore to keep a note here.',
                      textAlign: TextAlign.center,
                    ),
                  ],
                ),
              ),
            );
          }
          Widget tile(int i, {bool wide = false}) {
            final note = notes[i];
            final featured = i == 0 && !savedOnly;
            // Each tab keeps its own route animation identity.
            final cover = _Cover(note: note, tag: (savedOnly, note.title));
            return InkWell(
              borderRadius: BorderRadius.circular(16),
              onTap: () => openPage<void>(
                context,
                (_) => _Reader(note: note, saved: saved, cover: cover),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  if (featured || wide) ...[
                    AspectRatio(aspectRatio: wide ? 1.8 : 1.55, child: cover),
                    const SizedBox(height: 16),
                  ],
                  Row(
                    children: [
                      if (!featured && !wide) ...[
                        SizedBox.square(dimension: 70, child: cover),
                        const SizedBox(width: 14),
                      ],
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              note.time,
                              style: Theme.of(context).textTheme.labelSmall
                                  ?.copyWith(
                                    letterSpacing: 1.5,
                                    fontWeight: FontWeight.bold,
                                  ),
                            ),
                            const SizedBox(height: 5),
                            Text(
                              note.title,
                              style: editorial(
                                featured ? (wide ? 48 : 34) : (wide ? 28 : 23),
                              ),
                            ),
                          ],
                        ),
                      ),
                      _BookmarkButton(saved: saved, note: note),
                    ],
                  ),
                  if (featured)
                    Text(
                      note.body.split('\n').first,
                      style: TextStyle(fontSize: wide ? 19 : 16, height: 1.5),
                    ),
                ],
              ),
            );
          }

          // Keep phone proportions in narrow windows. On the desktop the
          // secondary prompts sit alongside the featured illustration.
          return LayoutBuilder(
            builder: (context, size) {
              const padding = EdgeInsets.fromLTRB(20, 18, 20, 32);
              if (size.maxWidth >= 820) {
                return SingleChildScrollView(
                  padding: padding,
                  child: savedOnly
                      ? Wrap(
                          spacing: 24,
                          runSpacing: 28,
                          children: [
                            for (var i = 0; i < notes.length; i++)
                              SizedBox(
                                width: (size.maxWidth - 88) / 3,
                                child: tile(i, wide: true),
                              ),
                          ],
                        )
                      : Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Expanded(flex: 7, child: tile(0, wide: true)),
                            const SizedBox(width: 40),
                            Expanded(
                              flex: 4,
                              child: Column(
                                children: [
                                  for (var i = 1; i < notes.length; i++) ...[
                                    if (i > 1) const SizedBox(height: 32),
                                    tile(i, wide: true),
                                  ],
                                ],
                              ),
                            ),
                          ],
                        ),
                );
              }
              return ListView.separated(
                padding: padding,
                itemCount: notes.length,
                separatorBuilder: (_, _) => const Padding(
                  padding: EdgeInsets.symmetric(vertical: 16),
                  child: Divider(),
                ),
                itemBuilder: (_, i) => tile(i),
              );
            },
          );
        },
      ),
    );
  }
}

class _ReminderPage extends StatefulWidget {
  const _ReminderPage(this.device);
  final DeviceReminders device;
  @override
  State<_ReminderPage> createState() => _ReminderPageState();
}

class _ReminderPageState extends State<_ReminderPage> {
  bool busy = false;
  String? feedback;
  int revision = 0;

  Future<void> update(DateTime? due) async {
    if (busy) return;
    setState(() => busy = true);
    final device = widget.device;
    final ok = due == null
        ? await device.cancel(1)
        : (kIsWeb || await device.requestPermission()) &&
              await device.schedule(1, due);
    if (!mounted) return;
    setState(() {
      busy = false;
      revision++;
      feedback = !ok
          ? 'Couldn’t change the reminder. Check notification access.'
          : due == null
          ? 'Reading reminder cancelled.'
          : 'Reminder set for ${MaterialLocalizations.of(context).formatMediumDate(due)} at ${TimeOfDay.fromDateTime(due).format(context)}.';
    });
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(
      title: const FittedBox(
        fit: BoxFit.scaleDown,
        child: Text('Reading reminder'),
      ),
    ),
    body: SafeArea(
      child: ListView(
        padding: const EdgeInsets.all(22),
        children: [
          DeviceReminderSettings(
            key: ValueKey(revision),
            reminders: widget.device,
          ),
          const Divider(height: 38),
          Text('Make time to read', style: editorial(30)),
          const SizedBox(height: 8),
          const Text(
            kIsWeb
                ? 'Keep this tab open to see your reminder. Choosing a new time replaces the previous one.'
                : 'Choose one reminder on this device. Picking a new time replaces the previous reminder.',
          ),
          const SizedBox(height: 22),
          FilledButton(
            onPressed: busy
                ? null
                : () {
                    final now = DateTime.now();
                    update(DateTime(now.year, now.month, now.day + 1, 9));
                  },
            child: const Text('Tomorrow at 09:00'),
          ),
          const SizedBox(height: 10),
          OutlinedButton(
            onPressed: busy
                ? null
                : () => update(DateTime.now().add(const Duration(minutes: 10))),
            child: const Text('In 10 minutes'),
          ),
          TextButton(
            onPressed: busy ? null : () => update(null),
            child: const Text('Cancel reminder'),
          ),
          if (feedback != null)
            Semantics(
              liveRegion: true,
              child: Text(feedback!, textAlign: TextAlign.center),
            ),
        ],
      ),
    ),
  );
}

class _Reader extends StatelessWidget {
  const _Reader({required this.note, required this.saved, required this.cover});

  final _Note note;
  final _Bookmarks saved;
  final _Cover cover;

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(
      actions: [
        _BookmarkButton(saved: saved, note: note),
        const SizedBox(width: 8),
      ],
    ),
    body: SafeArea(
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 640),
          child: ListView(
            padding: const EdgeInsets.fromLTRB(20, 8, 20, 40),
            children: [
              AspectRatio(aspectRatio: 1.25, child: cover),
              const SizedBox(height: 28),
              Text(
                note.time,
                style: Theme.of(context).textTheme.labelMedium
                    ?.copyWith(letterSpacing: 1.5),
              ),
              const SizedBox(height: 8),
              Text(note.title, style: editorial(40)),
              const SizedBox(height: 18),
              Text(
                note.body,
                style: const TextStyle(fontSize: 18, height: 1.6),
              ),
            ],
          ),
        ),
      ),
    ),
  );
}

class _BookmarkButton extends StatelessWidget {
  const _BookmarkButton({required this.saved, required this.note});
  final _Bookmarks saved;
  final _Note note;

  @override
  Widget build(BuildContext context) => ValueListenableBuilder(
    valueListenable: saved,
    builder: (context, bookmarks, _) {
      final active = bookmarks.contains(note);
      return IconButton(
        tooltip: active ? 'Remove ${note.title}' : 'Save ${note.title}',
        icon: Icon(active ? Icons.bookmark : Icons.bookmark_outline),
        onPressed: () => saved.value = active
            ? bookmarks.difference({note})
            : {...bookmarks, note},
      );
    },
  );
}

class _Cover extends StatelessWidget {
  const _Cover({required this.note, required this.tag});
  final _Note note;
  final Object tag;

  @override
  Widget build(BuildContext context) {
    final art = ClipRRect(
      borderRadius: BorderRadius.circular(16),
      child: CustomPaint(painter: _Horizon(note)),
    );
    return reduceMotion(context) ? art : Hero(tag: tag, child: art);
  }
}

// Resolution-independent sample artwork. Replace with your own asset or image.
class _Horizon extends CustomPainter {
  const _Horizon(this.note);
  final _Note note;

  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;
    final brush = Paint()..color = note.sky;
    canvas.drawRect(Offset.zero & size, brush);
    canvas.drawCircle(
      Offset(w * .67, h * .37),
      size.shortestSide * .23,
      brush..color = const Color(0xfffff6dd),
    );
    for (var i = 0; i < 4; i++) {
      final y = h * (.38 + i * .15);
      final swing = h * (i.isEven ? .24 : -.24);
      final ridge = Path()
        ..moveTo(0, y)
        ..cubicTo(.38 * w, y + swing, .56 * w, y - swing, w, y + swing * .5)
        ..lineTo(w, h)
        ..lineTo(0, h)
        ..close();
      brush.color = i < 2
          ? Color.lerp(note.sky, note.hills, .36 + i * .32)!
          : Color.lerp(note.hills, const Color(0xff1b1820), (i - 2) * .54)!;
      canvas.drawPath(ridge, brush);
    }
  }

  @override
  bool shouldRepaint(_Horizon oldDelegate) => note != oldDelegate.note;
}
