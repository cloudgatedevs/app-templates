part of 'main.dart';

class _Project {
  _Project(this.name, this.icon, this.color, {this.completed = false});
  String name;
  final IconData icon;
  final Color color;
  bool completed;
  bool saved = false;
}

enum _Filter {
  all('All projects'),
  active('In progress'),
  done('Completed');

  const _Filter(this.label);
  final String label;
}

class _Dashboard extends StatefulWidget {
  const _Dashboard({
    required this.projects,
    required this.onChange,
    this.savedOnly = false,
    this.onTheme,
    this.reminders,
    this.inbox,
    this.push,
  });
  final List<_Project> projects;
  final VoidCallback onChange;
  final bool savedOnly;
  final DeviceReminders? reminders;
  final CloudgateNotificationInbox? inbox;
  final CloudgatePush? push;
  final ValueChanged<ThemeMode>? onTheme;

  @override
  State<_Dashboard> createState() => _DashboardState();
}

class _DashboardState extends State<_Dashboard> {
  _Filter filter = _Filter.all;

  Future<void> edit([_Project? project]) async {
    final form = GlobalKey<FormState>();
    var name = project?.name ?? '';
    var completed = project?.completed ?? false;
    final save = await showDialog<bool>(
      context: context,
      builder: (context) => StatefulBuilder(
        builder: (context, update) {
          return AlertDialog(
            scrollable: true,
            title: Text(project == null ? 'New project' : 'Edit project'),
            content: Form(
              key: form,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const SizedBox(height: 8),
                  TextFormField(
                    initialValue: name,
                    maxLength: 48,
                    autofocus: true,
                    decoration: const InputDecoration(
                      labelText: 'Project name',
                      helperText: 'Changes last for this session.',
                      helperMaxLines: 2,
                    ),
                    validator: (value) => value == null || value.trim().isEmpty
                        ? 'Enter a project name'
                        : null,
                    onChanged: (value) => name = value,
                  ),
                  SwitchListTile(
                    contentPadding: EdgeInsets.zero,
                    value: completed,
                    onChanged: (value) => update(() => completed = value),
                    title: const Text('Completed'),
                  ),
                ],
              ),
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.pop(context),
                child: const Text('Cancel'),
              ),
              FilledButton(
                onPressed: () {
                  if (form.currentState!.validate()) {
                    Navigator.pop(context, true);
                  }
                },
                child: const Text('Save changes'),
              ),
            ],
          );
        },
      ),
    );
    if (!mounted || save != true) return;
    final item =
        project ??
        _Project(name.trim(), Icons.folder_outlined, const Color(0xff405ac7));
    item.name = name.trim();
    item.completed = completed;
    if (project == null) widget.projects.insert(0, item);
    filter = _Filter.all;
    widget.onChange();
  }

  @override
  Widget build(BuildContext context) {
    final dark = Theme.of(context).brightness == Brightness.dark;
    final projects = widget.projects
        .where(
          (project) => widget.savedOnly
              ? project.saved
              : filter == _Filter.all ||
                    project.completed == (filter == _Filter.done),
        )
        .toList();
    final done = widget.projects.where((p) => p.completed).length;
    return Scaffold(
      appBar: AppBar(
        title: Row(
          children: [
            const FlutterLogo(size: 28),
            const SizedBox(width: 10),
            Flexible(
              child: FittedBox(
                fit: BoxFit.scaleDown,
                child: Text(
                  widget.savedOnly ? 'Saved projects' : appTitle,
                  style: const TextStyle(
                    fontSize: 22,
                    fontWeight: FontWeight.w700,
                    letterSpacing: -.8,
                  ),
                ),
              ),
            ),
          ],
        ),
        actions: [
          if (widget.inbox != null)
            CloudgateNotificationBell(
              inbox: widget.inbox!,
              reminders: widget.reminders,
              push: widget.push,
            ),
          if (widget.reminders != null)
            IconButton(
              tooltip: 'Project reminder',
              icon: const Icon(Icons.alarm_outlined),
              onPressed: () => openPage<void>(
                context,
                (_) => _ReminderPage(widget.reminders!),
              ),
            ),
          if (widget.onTheme != null)
            IconButton(
              tooltip: dark ? 'Use light theme' : 'Use dark theme',
              icon: Icon(
                dark ? Icons.light_mode_outlined : Icons.dark_mode_outlined,
              ),
              onPressed: () =>
                  widget.onTheme!(dark ? ThemeMode.light : ThemeMode.dark),
            ),
          const SizedBox(width: 8),
        ],
      ),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.fromLTRB(18, 14, 18, 32),
          children: [
            if (!widget.savedOnly) ...[
              _Overview(
                total: widget.projects.length,
                done: done,
                add: () => edit(),
              ),
              const SizedBox(height: 20),
              Wrap(
                spacing: 8,
                children: [
                  for (final option in _Filter.values)
                    ChoiceChip(
                      label: Text(option.label),
                      backgroundColor: Theme.of(context).colorScheme.surface,
                      showCheckmark: false,
                      selected: filter == option,
                      onSelected: (_) => setState(() => filter = option),
                    ),
                ],
              ),
              const SizedBox(height: 12),
            ],
            if (projects.isEmpty)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 60),
                child: Text(
                  widget.savedOnly
                      ? 'Tap a bookmark on Home to save a project here.'
                      : 'No projects match this filter.',
                  textAlign: TextAlign.center,
                ),
              )
            else
              LayoutBuilder(
                builder: (context, size) {
                  final columns = size.maxWidth >= 900
                      ? 3
                      : size.maxWidth >= 580
                      ? 2
                      : 1;
                  const gap = 14.0;
                  return Wrap(
                    spacing: gap,
                    runSpacing: columns > 1 ? gap : 8,
                    children: [
                      for (final p in projects)
                        SizedBox(
                          width:
                              (size.maxWidth - (columns - 1) * gap) / columns,
                          child: _ProjectCard(
                            project: p,
                            compact: columns == 1,
                            onOpen: () => edit(p),
                            onSave: () {
                              p.saved = !p.saved;
                              widget.onChange();
                            },
                          ),
                        ),
                    ],
                  );
                },
              ),
          ],
        ),
      ),
    );
  }
}

class _ProjectCard extends StatelessWidget {
  const _ProjectCard({
    required this.project,
    required this.compact,
    required this.onOpen,
    required this.onSave,
  });
  final _Project project;
  final bool compact;
  final VoidCallback onOpen, onSave;

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    final dark = colors.brightness == Brightness.dark;
    final badge = Container(
      width: 46,
      height: 46,
      decoration: BoxDecoration(
        color: project.color.withValues(alpha: dark ? .24 : .10),
        borderRadius: BorderRadius.circular(14),
      ),
      child: Icon(
        project.icon,
        color: dark
            ? Color.lerp(project.color, Colors.white, .55)
            : project.color,
      ),
    );
    final save = IconButton(
      tooltip: project.saved
          ? 'Remove ${project.name}'
          : 'Save ${project.name}',
      onPressed: onSave,
      color: project.saved ? colors.primary : colors.onSurfaceVariant,
      icon: Icon(
        project.saved ? Icons.bookmark_rounded : Icons.bookmark_border_rounded,
      ),
    );
    final text = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          project.name,
          style: TextStyle(
            fontSize: compact ? 17 : 20,
            fontWeight: FontWeight.w700,
            letterSpacing: -.5,
          ),
        ),
        const SizedBox(height: 5),
        Row(
          children: [
            Icon(
              project.completed
                  ? Icons.check_circle_rounded
                  : Icons.timelapse_rounded,
              size: 16,
              color: project.completed
                  ? (dark ? const Color(0xff59d5ab) : const Color(0xff008465))
                  : (dark ? const Color(0xffaebaff) : const Color(0xff5269ca)),
            ),
            const SizedBox(width: 6),
            Flexible(
              child: Text(
                project.completed ? 'Completed' : 'In progress',
                style: TextStyle(color: colors.onSurfaceVariant),
              ),
            ),
          ],
        ),
      ],
    );
    final shape = RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(18),
      side: BorderSide(color: colors.outlineVariant),
    );
    return Material(
      shape: shape,
      color: dark ? const Color(0xff1d2333) : Colors.white,
      child: InkWell(
        customBorder: shape,
        onTap: onOpen,
        child: Padding(
          padding: compact
              ? const EdgeInsets.fromLTRB(15, 10, 6, 10)
              : const EdgeInsets.fromLTRB(21, 18, 12, 20),
          child: compact
              ? Row(
                  children: [
                    badge,
                    const SizedBox(width: 14),
                    Expanded(child: text),
                    save,
                  ],
                )
              : Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(children: [badge, const Spacer(), save]),
                    const SizedBox(height: 18),
                    text,
                  ],
                ),
        ),
      ),
    );
  }
}

class _Overview extends StatelessWidget {
  const _Overview({required this.total, required this.done, required this.add});
  final int total, done;
  final VoidCallback add;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, size) {
      final compact = size.maxWidth < 580;
      return ClipRRect(
        borderRadius: BorderRadius.circular(23),
        child: DecoratedBox(
          decoration: const BoxDecoration(
            gradient: LinearGradient(
              colors: [Color(0xff172d73), Color(0xff3d52cd)],
            ),
          ),
          child: Stack(
            children: [
              Positioned.fill(child: CustomPaint(painter: _Layers())),
              Padding(
                padding: EdgeInsets.all(compact ? 22 : 34),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'My projects',
                      style: TextStyle(
                        color: Colors.white,
                        fontWeight: FontWeight.w700,
                        fontSize: compact ? 29 : 40,
                        letterSpacing: -1.4,
                        height: 1.1,
                      ),
                    ),
                    const SizedBox(height: 8),
                    Text(
                      '${total - done} in progress  ·  $done completed',
                      style: TextStyle(
                        color: const Color(0xffe1e8ff),
                        fontSize: compact ? 14 : 16,
                      ),
                    ),
                    const SizedBox(height: 22),
                    FilledButton.icon(
                      style: FilledButton.styleFrom(
                        backgroundColor: Colors.white,
                        foregroundColor: const Color(0xff192f78),
                        minimumSize: const Size(48, 44),
                      ),
                      icon: const Icon(Icons.add_rounded),
                      label: const Text('New project'),
                      onPressed: add,
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      );
    },
  );
}

// Decorative layers resize with the dashboard and need no network requests.
class _Layers extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final scale = (size.width * .43).clamp(100.0, size.height * 1.65);
    canvas.translate(
      size.width - scale * (size.width < 580 ? .84 : 1.04),
      size.height * .60,
    );
    canvas.scale(scale);
    final paint = Paint();
    canvas.drawCircle(
      const Offset(.58, .04),
      .53,
      paint..color = const Color(0x224d9eff),
    );
    canvas.drawCircle(
      const Offset(.58, .04),
      .40,
      paint..color = const Color(0x404d9eff),
    );
    canvas.rotate(-.33);
    for (var i = 0; i < 3; i++) {
      final path = Path()
        ..moveTo(.13, .19)
        ..lineTo(.47, .025)
        ..lineTo(.78, .19)
        ..lineTo(.44, .36)
        ..close();
      paint.color = const [
        Color(0xff7f8bff),
        Color(0xff4dc8fd),
        Color(0xff9aeee8),
      ][i];
      canvas.drawPath(path, paint);
      canvas.translate(.015, -.109);
    }
  }

  @override
  bool shouldRepaint(_Layers oldDelegate) => false;
}
