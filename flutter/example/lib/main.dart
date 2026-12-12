import 'package:cloudgate_mobile/cloudgate_mobile.dart';
import 'package:material_ui/material_ui.dart';

void main() => runApp(const FieldNotes());

class FieldNotes extends StatefulWidget {
  const FieldNotes({super.key});

  @override
  State<FieldNotes> createState() => _FieldNotesState();
}

class _FieldNotesState extends State<FieldNotes> {
  ThemeMode mode = ThemeMode.system;
  int tab = 0;
  final saved = ValueNotifier<Set<_Note>>({});

  @override
  void dispose() {
    saved.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Field notes',
      debugShowCheckedModeBanner: false,
      themeMode: mode,
      theme: mobileTheme(Brightness.light),
      darkTheme: mobileTheme(Brightness.dark),
      home: MobileShell(
        index: tab,
        onSelect: (next) => setState(() => tab = next),
        tabs: [
          MobileTab(
            'Explore',
            Icons.explore_outlined,
            _Shelf(
              saved: saved,
              onTheme: (next) => setState(() => mode = next),
            ),
          ),
          MobileTab(
            'Saved',
            Icons.bookmark_outline,
            _Shelf(saved: saved, savedOnly: true),
          ),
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
  const _Shelf({required this.saved, this.savedOnly = false, this.onTheme});

  final _Bookmarks saved;
  final bool savedOnly;
  final ValueChanged<ThemeMode>? onTheme;

  @override
  Widget build(BuildContext context) {
    final dark = Theme.of(context).brightness == Brightness.dark;
    return Scaffold(
      appBar: AppBar(
        title: Text(savedOnly ? 'Bookmarks' : 'Field notes'),
        actions: [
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
          return ListView.separated(
            padding: const EdgeInsets.fromLTRB(20, 18, 20, 32),
            itemCount: notes.length,
            separatorBuilder: (_, _) => const Padding(
              padding: EdgeInsets.symmetric(vertical: 16),
              child: Divider(),
            ),
            itemBuilder: (context, i) {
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
                    if (featured) ...[
                      AspectRatio(aspectRatio: 1.55, child: cover),
                      const SizedBox(height: 16),
                    ],
                    Row(
                      children: [
                        if (!featured) ...[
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
                                style: editorial(featured ? 34 : 23),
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
                        style: const TextStyle(fontSize: 16, height: 1.5),
                      ),
                  ],
                ),
              );
            },
          );
        },
      ),
    );
  }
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
