import 'dart:async';

import 'package:cloudgate_mobile/cloudgate_mobile.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

typedef _Json = Map<String, dynamic>;

const _count = 'notifications/unread-count';
const _list = 'notifications/list';
const _read = 'notifications/read';
const _readAll = 'notifications/read-all';
const _changes = 'notifications/changes';

_Json _notice(int id, {bool read = false}) => {
  'id': 'notice-$id',
  'title': 'Update $id',
  'body': 'Details for update $id',
  'creationTime': '2026-01-11T12:34:00Z',
  'isRead': read,
};

/// The server owns read state. Tests may delay or replace a single response.
class _Transport {
  final rows = [_notice(1), _notice(2, read: true)];
  final calls = <(String, _Json)>[];
  final next = <String, Future<_Json>>{};
  int cursor = 0;

  List<_Json> requests(String route) => [
    for (final (path, fields) in calls)
      if (path == route) fields,
  ];

  Completer<_Json> hold(String route) {
    final result = Completer<_Json>();
    next[route] = result.future;
    return result;
  }

  Future<_Json> post(String route, _Json fields) async {
    calls.add((route, fields));
    final response = next.remove(route);
    if (response != null) return response;
    final unread = rows.where((row) => row['isRead'] == false);
    switch (route) {
      case _count:
        return {'unreadCount': unread.length};
      case _list:
        final matches = fields['unreadOnly'] == true ? unread : rows;
        return {
          'totalCount': matches.length,
          'items': matches.skip(fields['skip']).take(fields['take']).toList(),
        };
      case _read:
        rows.singleWhere((row) => row['id'] == fields['id'])['isRead'] = true;
        return {'read': true};
      case _readAll:
        final updated = unread.length;
        for (final row in rows) {
          row['isRead'] = true;
        }
        return {'updatedCount': updated};
      case _changes:
        return {'cursor': cursor};
      default:
        throw UnsupportedError(route);
    }
  }
}

class _Reminders extends DeviceReminders {
  _Reminders() : super(account: 'local-test');

  bool allowed = false;
  int prompts = 0;

  @override
  Future<bool> enabled() async => allowed;

  @override
  Future<bool> requestPermission() async {
    prompts++;
    return allowed;
  }
}

void main() {
  late _Transport api;
  late CloudgateNotificationInbox inbox;

  setUp(() {
    api = _Transport();
    inbox = CloudgateNotificationInbox(post: api.post);
  });
  tearDown(() => inbox.dispose());

  test(
    'closed inbox fetches just the badge and drops notices on close',
    () async {
      await inbox.refresh();
      await inbox.refresh(more: true);
      await inbox.filter(true);
      expect(api.requests(_count), [{}]);
      expect(api.requests(_list), isEmpty);
      expect(inbox.unread, 1);
      await inbox.open();
      final first = inbox.items.first;
      expect(first.style, 'info');
      expect(first.created, DateTime.utc(2026, 1, 11, 12, 34).toLocal());
      expect(() => inbox.items.clear(), throwsUnsupportedError);
      inbox.close();
      expect(inbox.items, isEmpty);
      expect(inbox.unread, 1);
      expect(await inbox.markRead(first), isFalse);
      expect(await inbox.markAllRead(), isFalse);
      expect(api.requests(_read), isEmpty);
      expect(api.requests(_readAll), isEmpty);
    },
  );

  test(
    'paging deduplicates overlaps, stops at the end and resets for unread',
    () async {
      api.rows
        ..clear()
        ..addAll(List.generate(27, (i) => _notice(i, read: i.isEven)));
      await inbox.open();
      expect(inbox.items, hasLength(25));
      expect(inbox.hasMore, isTrue);
      // A new row on the server shifts the last row into both pages.
      api.rows.insert(0, _notice(27));
      await inbox.refresh(more: true);
      expect(
        inbox.items.map((m) => m.id),
        List.generate(27, (i) => 'notice-$i'),
      );
      expect(inbox.hasMore, isFalse);
      await inbox.refresh(more: true);
      await inbox.filter(true);
      await inbox.filter(true);
      expect(inbox.items, hasLength(14));
      expect(inbox.items.every((m) => !m.isRead), isTrue);
      expect(api.requests(_list), [
        {'skip': 0, 'take': 25, 'unreadOnly': false},
        {'skip': 25, 'take': 25, 'unreadOnly': false},
        {'skip': 0, 'take': 25, 'unreadOnly': true},
      ]);
    },
  );

  for (final env in ['sbx', 'prod']) {
    test('direct IdP scopes every request to $env', () async {
      final direct = CloudgateNotificationInbox.idp(
        post: api.post,
        production: env == 'prod',
      );
      addTearDown(direct.dispose);
      api.rows.add(_notice(3));
      await direct.open();
      expect(await direct.markRead(direct.items.first), isTrue);
      expect(await direct.markAllRead(), isTrue);
      expect(direct.unread, 0);
      expect(direct.live, isFalse);
      for (final (_, fields) in api.calls) {
        expect(fields['environment'], env);
      }
    });
  }

  test(
    'stale pages and failures cannot replace a newer filter or closed view',
    () async {
      final original = api.hold(_list);
      final opening = inbox.open();
      expect(inbox.loading, isTrue);
      await inbox.filter(true);
      original.complete({'items': api.rows, 'totalCount': 2});
      await opening;
      expect(inbox.items.single.id, 'notice-1');
      expect(inbox.loading, isFalse);
      final stale = api.hold(_list);
      final pending = inbox.refresh();
      inbox.close();
      stale.completeError(StateError('offline'));
      await pending;
      expect(inbox.failed, isFalse);
      expect(inbox.items, isEmpty);
      await inbox.open();
      expect(inbox.unreadOnly, isFalse);
      expect(inbox.items, hasLength(2));
    },
  );

  test(
    'bad counts and malformed pages preserve the last valid snapshot',
    () async {
      await inbox.open();
      final snapshot = inbox.items;
      api.next[_count] = Future.value({'unreadCount': -1});
      await inbox.refresh();
      expect(inbox.failed, isTrue);
      expect(inbox.unread, 1);
      api.rows.add(_notice(3)..remove('creationTime'));
      await inbox.refresh();
      expect(inbox.failed, isTrue);
      expect(inbox.loading, isFalse);
      expect(inbox.items, same(snapshot));
      expect(inbox.unread, 1);
      api.rows.last = _notice(3);
      await inbox.refresh();
      expect(inbox.failed, isFalse);
      expect(inbox.unread, 2);
    },
  );

  test('read rejects stale, already read and concurrent actions and queues one refresh', () async {
    await inbox.open();
    final stale = inbox.items.first;
    await inbox.refresh();
    expect(await inbox.markRead(stale), isFalse);
    expect(await inbox.markRead(inbox.items.last), isFalse);
    final delayed = api.hold(_read);
    final saving = inbox.markRead(inbox.items.first);
    expect(inbox.saving, isTrue);
    expect(await inbox.markAllRead(), isFalse);
    await inbox.refresh();
    await inbox.refresh();
    expect(api.requests(_list), hasLength(2));
    api.rows.add(_notice(3));
    delayed.complete({'read': false});
    expect(await saving, isFalse);
    expect(inbox.saving, isFalse);
    expect(inbox.unread, 2);
    expect(api.requests(_list), hasLength(3));
    expect(api.requests(_read), [
      {'id': 'notice-1'},
    ]);
    expect(api.requests(_readAll), isEmpty);
  });

  test('sign-out clears data and ignores late writes and reads', () async {
    final session = CloudgateNotificationInbox(post: api.post);
    await session.open();
    final write = api.hold(_readAll);
    final saving = session.markAllRead();
    session.dispose();
    write.complete({'updatedCount': 1});
    expect(await saving, isFalse);
    expect(session.items, isEmpty);
    expect(session.unread, isNull);
    final other = CloudgateNotificationInbox(post: api.post);
    final count = api.hold(_count);
    final opening = other.open();
    other.dispose();
    count.complete({'unreadCount': 10});
    await opening;
    await other.refresh();
    expect(other.items, isEmpty);
    expect(other.unread, isNull);
    expect(api.requests(_count), hasLength(2));
  });

  testWidgets(
    'live polling refreshes on change and invalidates background responses',
    (tester) async {
      final state = tester.binding.handleAppLifecycleStateChanged;
      state(AppLifecycleState.resumed);
      final live = CloudgateNotificationInbox(post: api.post);
      try {
        live.start();
        live.start();
        await tester.pump(const Duration(milliseconds: 1));
        expect(api.requests(_count), hasLength(1));
        expect(api.requests(_changes), [
          {'cursor': 0},
        ]);
        api.cursor = 4;
        api.rows.add(_notice(3));
        await tester.pump(const Duration(milliseconds: 400));
        expect(live.unread, 2);
        final previous = api.hold(_changes);
        await tester.pump(const Duration(milliseconds: 400));
        expect(api.requests(_changes).last, {'cursor': 4});
        state(AppLifecycleState.inactive);
        state(AppLifecycleState.hidden);
        state(AppLifecycleState.paused);
        await tester.pump(const Duration(seconds: 2));
        expect(api.requests(_count), hasLength(2));
        state(AppLifecycleState.hidden);
        state(AppLifecycleState.inactive);
        state(AppLifecycleState.resumed);
        previous.complete({'cursor': 99});
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 1));
        expect(api.requests(_changes).last, {'cursor': 4});
        expect(api.requests(_count), hasLength(3));
        expect(api.requests(_list), isEmpty);
      } finally {
        live.dispose();
      }
      final completed = api.calls.length;
      await tester.pump(const Duration(minutes: 2));
      expect(api.calls, hasLength(completed));
    },
  );

  testWidgets(
    'invalid live cursor falls back to count and backs off before retry',
    (tester) async {
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
      final live = CloudgateNotificationInbox(post: api.post);
      try {
        api.next[_changes] = Future.value({'cursor': -1});
        live.start();
        await tester.pump(const Duration(milliseconds: 1));
        expect(api.requests(_count), hasLength(2));
        await tester.pump(const Duration(seconds: 9));
        expect(api.requests(_changes), hasLength(1));
        await tester.pump(const Duration(seconds: 1));
        expect(api.requests(_changes), [
          {'cursor': 0},
          {'cursor': 0},
        ]);
      } finally {
        live.dispose();
      }
    },
  );

  Future<void> showInbox(WidgetTester tester) async {
    await tester.pumpWidget(
      MaterialApp(
        theme: mobileTheme(Brightness.light),
        home: CloudgateNotificationsPage(inbox: inbox),
      ),
    );
    await tester.pumpAndSettle();
  }

  testWidgets('bell caps its badge, opens on tap and drops the page on back', (
    tester,
  ) async {
    api.next[_count] = Future.value({'unreadCount': 120});
    await inbox.refresh();
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(body: CloudgateNotificationBell(inbox: inbox)),
      ),
    );
    expect(find.text('99+'), findsOneWidget);
    expect(api.requests(_list), isEmpty);
    await tester.tap(find.byTooltip('Cloudgate notifications, 120 unread'));
    await tester.pumpAndSettle();
    expect(find.text('Cloudgate inbox'), findsOneWidget);
    expect(api.requests(_read), isEmpty);
    await tester.pageBack();
    await tester.pumpAndSettle();
    expect(inbox.items, isEmpty);
    expect(find.byTooltip('Cloudgate notifications, 1 unread'), findsOneWidget);
  });

  testWidgets(
    'unread filter and explicit mark update only the selected notice',
    (tester) async {
      await showInbox(tester);
      await tester.tap(find.text('Unread (1)'));
      await tester.pumpAndSettle();
      expect(find.text('Update 2'), findsNothing);
      await tester.tap(find.text('Mark as read'));
      await tester.pumpAndSettle();
      expect(api.requests(_read), [
        {'id': 'notice-1'},
      ]);
      expect(api.requests(_readAll), isEmpty);
      expect(find.text('You’re all caught up.'), findsOneWidget);
      expect(find.text('Mark all as read'), findsNothing);
      await tester.tap(find.text('All'));
      await tester.pumpAndSettle();
      expect(find.text('Update 1'), findsOneWidget);
      expect(find.text('Mark as read'), findsNothing);
    },
  );

  testWidgets(
    'mark all requires confirmation about other apps in this environment',
    (tester) async {
      api.rows.add(_notice(3));
      await showInbox(tester);
      await tester.tap(find.text('Mark all as read'));
      await tester.pumpAndSettle();
      expect(find.textContaining('other apps'), findsOneWidget);
      expect(find.textContaining('same environment'), findsOneWidget);
      await tester.tap(find.text('Cancel'));
      await tester.pumpAndSettle();
      expect(api.requests(_readAll), isEmpty);
      expect(inbox.unread, 2);
      await tester.tap(find.text('Mark all as read'));
      await tester.pumpAndSettle();
      await tester.tap(find.widgetWithText(FilledButton, 'Mark all as read'));
      await tester.pumpAndSettle();
      expect(api.requests(_readAll), [{}]);
      expect(inbox.unread, 0);
      expect(inbox.items.every((item) => item.isRead), isTrue);
    },
  );

  testWidgets('device permission is requested only after tapping Enable', (
    tester,
  ) async {
    final reminders = _Reminders();
    addTearDown(reminders.dispose);
    await tester.pumpWidget(
      MaterialApp(
        home: CloudgateNotificationsPage(inbox: inbox, reminders: reminders),
      ),
    );
    await tester.pumpAndSettle();
    expect(reminders.prompts, 0);
    await tester.tap(find.text('Enable'));
    await tester.pumpAndSettle();
    expect(reminders.prompts, 1);
    expect(find.textContaining('Notifications are off.'), findsOneWidget);
    reminders.allowed = true;
    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
    await tester.pumpAndSettle();
    expect(find.text('Notifications are allowed.'), findsOneWidget);
    expect(find.text('Enable'), findsNothing);
    expect(reminders.prompts, 1);
  });

  testWidgets('failed requests offer retry without exposing transport errors', (
    tester,
  ) async {
    final list = api.hold(_list);
    await tester.pumpWidget(
      MaterialApp(home: CloudgateNotificationsPage(inbox: inbox)),
    );
    list.completeError(StateError('private server data'));
    await tester.pumpAndSettle();
    expect(find.textContaining('private server data'), findsNothing);
    await tester.tap(find.text('Retry'));
    await tester.pumpAndSettle();
    expect(find.text('Update 1'), findsOneWidget);
    api.next[_read] = Future.value({'read': false});
    await tester.tap(find.text('Mark as read'));
    await tester.pumpAndSettle();
    expect(find.textContaining('Couldn’t update read status'), findsOneWidget);
    expect(inbox.unread, 1);
  });
}
