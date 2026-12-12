part of '../cloudgate_mobile.dart';

class CloudgateNotificationBell extends StatelessWidget {
  const CloudgateNotificationBell({
    super.key,
    required this.inbox,
    this.reminders,
    this.push,
    this.iconColor,
  });
  final CloudgateNotificationInbox inbox;
  final DeviceReminders? reminders;
  final Color? iconColor;
  final CloudgatePush? push;

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: inbox,
    builder: (context, _) {
      final n = inbox.unread ?? 0;
      return IconButton(
        tooltip: n == 0
            ? 'Cloudgate notifications'
            : 'Cloudgate notifications, $n unread',
        onPressed: () => openPage<void>(
          context,
          (_) => CloudgateNotificationsPage(
            inbox: inbox,
            reminders: reminders,
            push: push,
          ),
        ),
        icon: Badge(
          isLabelVisible: n > 0,
          label: Text(n > 99 ? '99+' : '$n'),
          child: Icon(
            Icons.notifications_none_rounded,
            color: iconColor,
            size: 28,
          ),
        ),
      );
    },
  );
}

/// A permission status control. Rendering it never requests access.
class DeviceReminderSettings extends StatefulWidget {
  const DeviceReminderSettings({super.key, required this.reminders});
  final DeviceReminders reminders;
  @override
  State<DeviceReminderSettings> createState() => _DeviceReminderSettingsState();
}

class _DeviceReminderSettingsState extends State<DeviceReminderSettings> {
  bool? enabled;
  bool asking = false;
  late final AppLifecycleListener listener;
  @override
  void initState() {
    super.initState();
    listener = AppLifecycleListener(onResume: check);
    check();
  }

  @override
  void didUpdateWidget(DeviceReminderSettings oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.reminders != widget.reminders) {
      enabled = null;
      check();
    }
  }

  Future<void> check() async {
    final source = widget.reminders;
    final ok = await source.enabled();
    if (mounted && widget.reminders == source) setState(() => enabled = ok);
  }

  Future<void> ask() async {
    setState(() => asking = true);
    final ok = await widget.reminders.requestPermission();
    if (!mounted) return;
    setState(() {
      enabled = ok;
      asking = false;
    });
    if (!ok) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            'Notifications are off. Check notification access in your device or browser settings.',
          ),
        ),
      );
    }
  }

  @override
  void dispose() {
    listener.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => ListTile(
    contentPadding: EdgeInsets.zero,
    leading: Icon(
      enabled == true
          ? Icons.notifications_active_outlined
          : Icons.notifications_none_rounded,
    ),
    title: const Text('Device reminders'),
    subtitle: Text(
      enabled == null
          ? 'Checking access…'
          : enabled!
          ? 'Notifications are allowed.'
          : 'Allow alerts for reminders you set.',
    ),
    trailing: enabled == false
        ? TextButton(
            onPressed: asking ? null : ask,
            child: const Text('Enable'),
          )
        : null,
  );
}

/// Separate consent for registering a device with Cloudgate. Permission for
/// a local reminder alone never enrolls a user for remote notifications.
class CloudgatePushSettings extends StatelessWidget {
  const CloudgatePushSettings({super.key, required this.push});
  final CloudgatePush push;

  Future<void> _change(BuildContext context, bool value) async {
    if (value) {
      final approved = await showDialog<bool>(
        context: context,
        builder: (c) => AlertDialog(
          title: const Text('Get updates on this device?'),
          content: const Text(
            'Cloudgate will link a device token to your account to send alerts for new inbox updates, even when the app is closed. Alerts hide message details. You can turn them off here.',
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(c, false),
              child: const Text('Cancel'),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(c, true),
              child: const Text('Allow updates'),
            ),
          ],
        ),
      );
      if (!context.mounted || approved != true) return;
    }
    final ok = value ? await push.enable() : await push.disable();
    if (!context.mounted || ok) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(
          value
              ? 'Couldn’t enable updates. Check notification access and your connection.'
              : 'Couldn’t confirm removal with Cloudgate. Retry when connected.',
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    if (!push.supported) return const SizedBox.shrink();
    return ListenableBuilder(
      listenable: push,
      builder: (context, _) {
        final text = push.busy
            ? 'Checking device registration…'
            : push.retryRemoval
            ? 'Removal hasn’t been confirmed. Retry when connected.'
            : push.subscribed && !push.enabled
            ? 'Alerts are blocked in device settings. You can still remove this subscription.'
            : push.failed
            ? 'Couldn’t confirm push settings.'
            : !push.configured
            ? 'Remote alerts aren’t configured for this build. You can still check the inbox here.'
            : push.enabled
            ? 'Generic alerts are on for this account, even when the app is closed.'
            : 'Get an alert for new inbox updates, even when the app is closed.';
        return ListTile(
          contentPadding: EdgeInsets.zero,
          leading: const Icon(Icons.phonelink_ring_outlined),
          title: const Text('Cloudgate push'),
          subtitle: Text(text),
          trailing: push.busy
              ? const SizedBox.square(
                  dimension: 20,
                  child: CircularProgressIndicator(strokeWidth: 2),
                )
              : push.retryRemoval
              ? TextButton(
                  onPressed: () => _change(context, false),
                  child: const Text('Retry'),
                )
              : push.failed && !push.configured && !push.subscribed
              ? IconButton(
                  onPressed: push.refresh,
                  tooltip: 'Retry push setup',
                  icon: const Icon(Icons.refresh),
                )
              : push.configured || push.subscribed
              ? Switch.adaptive(
                  value: push.subscribed,
                  onChanged: (value) => _change(context, value),
                )
              : null,
        );
      },
    );
  }
}

class CloudgateNotificationsPage extends StatefulWidget {
  const CloudgateNotificationsPage({
    super.key,
    required this.inbox,
    this.reminders,
    this.push,
  });
  final CloudgateNotificationInbox inbox;
  final DeviceReminders? reminders;
  final CloudgatePush? push;

  @override
  State<CloudgateNotificationsPage> createState() =>
      _CloudgateNotificationsPageState();
}

class _CloudgateNotificationsPageState
    extends State<CloudgateNotificationsPage> {
  CloudgateNotificationInbox get inbox => widget.inbox;
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) inbox.open();
    });
  }

  @override
  void dispose() {
    inbox.close();
    super.dispose();
  }

  Future<void> read([CloudgateNotice? item]) async {
    if (item == null) {
      final confirmed = await showDialog<bool>(
        context: context,
        builder: (c) => AlertDialog(
          title: const Text('Mark all as read?'),
          content: const Text(
            'This includes notifications from other apps using this Cloudgate account in the same environment.',
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(c, false),
              child: const Text('Cancel'),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(c, true),
              child: const Text('Mark all as read'),
            ),
          ],
        ),
      );
      if (!mounted || confirmed != true) return;
    }
    final ok = await (item == null
        ? inbox.markAllRead()
        : inbox.markRead(item));
    if (!ok && mounted)
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Couldn’t update read status. Refresh and try again.'),
        ),
      );
  }

  @override
  Widget build(BuildContext context) {
    final c = Theme.of(context).colorScheme;
    return Scaffold(
      appBar: AppBar(
        title: FittedBox(
          fit: BoxFit.scaleDown,
          child: Text('Notifications', style: editorial(29)),
        ),
        actions: [
          IconButton(
            tooltip: 'Refresh notifications',
            onPressed: () => inbox.refresh(),
            icon: const Icon(Icons.refresh),
          ),
        ],
      ),
      body: SafeArea(
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 640),
            child: ListenableBuilder(
              listenable: inbox,
              builder: (context, _) {
                return RefreshIndicator(
                  onRefresh: () => inbox.refresh(),
                  child: ListView(
                    padding: const EdgeInsets.fromLTRB(18, 6, 18, 32),
                    physics: const AlwaysScrollableScrollPhysics(),
                    children: [
                      if (widget.reminders != null) ...[
                        DeviceReminderSettings(reminders: widget.reminders!),
                      ],
                      if (widget.push?.supported == true)
                        CloudgatePushSettings(push: widget.push!),
                      if (widget.reminders != null ||
                          widget.push?.supported == true) ...[
                        const Divider(height: 26),
                      ],
                      Text('Cloudgate inbox', style: editorial(25)),
                      const SizedBox(height: 4),
                      Text(
                        'Updates across apps that share your Cloudgate account.',
                        style: TextStyle(color: c.onSurfaceVariant),
                      ),
                      const SizedBox(height: 14),
                      Wrap(
                        spacing: 8,
                        crossAxisAlignment: WrapCrossAlignment.center,
                        children: [
                          ChoiceChip(
                            label: const Text('All'),
                            selected: !inbox.unreadOnly,
                            showCheckmark: false,
                            onSelected: inbox.saving
                                ? null
                                : (_) => inbox.filter(false),
                          ),
                          ChoiceChip(
                            label: Text(
                              inbox.unread == null
                                  ? 'Unread'
                                  : 'Unread (${inbox.unread})',
                            ),
                            selected: inbox.unreadOnly,
                            showCheckmark: false,
                            onSelected: inbox.saving
                                ? null
                                : (_) => inbox.filter(true),
                          ),
                          if ((inbox.unread ?? 0) > 0)
                            TextButton(
                              onPressed: inbox.saving ? null : () => read(),
                              child: const Text('Mark all as read'),
                            ),
                        ],
                      ),
                      const SizedBox(height: 12),
                      if (inbox.loading || inbox.saving)
                        const LinearProgressIndicator(minHeight: 2),
                      if (inbox.failed)
                        ListTile(
                          contentPadding: EdgeInsets.zero,
                          title: const Text('Couldn’t refresh notifications.'),
                          trailing: TextButton(
                            onPressed: () => inbox.refresh(),
                            child: const Text('Retry'),
                          ),
                        ),
                      if (inbox.items.isEmpty &&
                          !inbox.loading &&
                          !inbox.failed)
                        Padding(
                          padding: const EdgeInsets.symmetric(vertical: 42),
                          child: Column(
                            children: [
                              CircleAvatar(
                                radius: 32,
                                backgroundColor: c.secondaryContainer,
                                foregroundColor: c.onSecondaryContainer,
                                child: const Icon(
                                  Icons.notifications_none_rounded,
                                  size: 30,
                                ),
                              ),
                              const SizedBox(height: 14),
                              Text(
                                inbox.unreadOnly
                                    ? 'You’re all caught up.'
                                    : 'No notifications yet.',
                                style: editorial(23),
                                textAlign: TextAlign.center,
                              ),
                            ],
                          ),
                        ),
                      for (final item in inbox.items)
                        _NoticeTile(
                          key: ValueKey(item.id),
                          item: item,
                          markRead: inbox.saving ? null : () => read(item),
                        ),
                      if (inbox.hasMore)
                        OutlinedButton(
                          onPressed: inbox.loading || inbox.saving
                              ? null
                              : () => inbox.refresh(more: true),
                          child: const Text('Show more'),
                        ),
                    ],
                  ),
                );
              },
            ),
          ),
        ),
      ),
    );
  }
}

class _NoticeTile extends StatelessWidget {
  const _NoticeTile({super.key, required this.item, required this.markRead});
  final CloudgateNotice item;
  final VoidCallback? markRead;
  @override
  Widget build(BuildContext context) {
    final c = Theme.of(context).colorScheme;
    final date = MaterialLocalizations.of(context)
        .formatShortDate(item.created);
    final time = TimeOfDay.fromDateTime(item.created).format(context);
    final icon = switch (item.style) {
      'success' => Icons.check_circle_outline_rounded,
      'warning' => Icons.warning_amber_rounded,
      'danger' => Icons.error_outline,
      _ => Icons.info_outline_rounded,
    };
    return Container(
      padding: const EdgeInsets.all(16),
      margin: const EdgeInsets.only(bottom: 10),
      decoration: BoxDecoration(
        color: item.isRead ? c.surface : c.secondaryContainer,
        border: Border.all(color: c.outlineVariant),
        borderRadius: BorderRadius.circular(20),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Icon(
                icon,
                size: 21,
                color: item.style == 'danger' ? c.error : c.onSurface,
              ),
              const SizedBox(width: 9),
              Expanded(
                child: Text(
                  item.title,
                  style: TextStyle(
                    fontWeight: item.isRead ? FontWeight.w500 : FontWeight.w700,
                    fontSize: 17,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Text(item.body, style: const TextStyle(height: 1.4)),
          const SizedBox(height: 8),
          Wrap(
            alignment: WrapAlignment.spaceBetween,
            crossAxisAlignment: WrapCrossAlignment.center,
            spacing: 12,
            children: [
              Text(
                '$date · $time',
                style: TextStyle(color: c.onSurfaceVariant, fontSize: 13),
              ),
              if (!item.isRead)
                TextButton(
                  onPressed: markRead,
                  child: const Text('Mark as read'),
                ),
            ],
          ),
        ],
      ),
    );
  }
}
