part of 'main.dart';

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
          ? 'Project reminder cancelled.'
          : 'Reminder set for ${MaterialLocalizations.of(context).formatMediumDate(due)} at ${TimeOfDay.fromDateTime(due).format(context)}.';
    });
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(
      title: const FittedBox(
        fit: BoxFit.scaleDown,
        child: Text('Project reminder'),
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
          Text(
            'Schedule a reminder',
            style: Theme.of(context).textTheme.headlineSmall,
          ),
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
