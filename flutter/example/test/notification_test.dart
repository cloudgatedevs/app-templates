import 'dart:async';

import 'package:cloudgate_mobile/cloudgate_mobile.dart';
import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter/services.dart' show MethodCall;
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile_starter/main.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('Flutter App project reminders', () {
    final messenger =
        TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger;
    final calls = <MethodCall>[];
    late bool enabled;
    late bool grant;
    late bool acceptChange;
    Completer<bool>? permission;

    setUp(() {
      calls.clear();
      enabled = false;
      grant = true;
      acceptChange = true;
      permission = null;
      messenger.setMockMethodCallHandler(DeviceReminders.channel, (call) async {
        calls.add(call);
        switch (call.method) {
          case 'status':
            return enabled;
          case 'requestNotifications':
            enabled = permission == null ? grant : await permission!.future;
            return enabled;
          case 'remind':
          case 'cancelReminder':
            return acceptChange;
          default:
            fail('Unexpected method ${call.method}');
        }
      });
    });

    tearDown(() {
      messenger.setMockMethodCallHandler(DeviceReminders.channel, null);
    });

    Future<void> open(WidgetTester tester) async {
      tester.view.physicalSize = const Size(390, 844);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      await tester.pumpWidget(const StarterApp(account: 'member:42'));
      expect(calls, isEmpty);
      await tester.tap(find.byTooltip('Project reminder'));
      await tester.pumpAndSettle();
      expect(find.text('Device reminders'), findsOneWidget);
      expect(calls.map((call) => call.method), ['status']);
    }

    Future<void> press(WidgetTester tester, String label) async {
      await tester.ensureVisible(find.text(label));
      await tester.tap(find.text(label));
      await tester.pumpAndSettle();
    }

    testWidgets('only an explicit Enable tap requests access', (tester) async {
      await open(tester);
      expect(find.text('Allow alerts for reminders you set.'), findsOneWidget);
      await press(tester, 'Enable');
      expect(find.text('Notifications are allowed.'), findsOneWidget);
      expect(find.text('Enable'), findsNothing);
      expect(calls.map((call) => call.method), [
        'status',
        'requestNotifications',
      ]);
    });

    testWidgets('schedules, replaces and cancels the same account reminder', (
      tester,
    ) async {
      await open(tester);
      final earliest = DateTime.now().add(const Duration(minutes: 10));
      await press(tester, 'In 10 minutes');
      final latest = DateTime.now().add(const Duration(minutes: 10));
      expect(find.textContaining('Reminder set for'), findsOneWidget);
      final first = calls.singleWhere((c) => c.method == 'remind');
      final at = first.arguments['at'];
      expect(
        at,
        inInclusiveRange(
          earliest.millisecondsSinceEpoch,
          latest.millisecondsSinceEpoch,
        ),
      );
      expect(first.arguments, {
        'account': 'member:42',
        'id': 1,
        'title': 'Project reminder',
        'body': 'Open the app to review your projects.',
        'at': at,
      });

      final now = DateTime.now();
      await press(tester, 'Tomorrow at 09:00');
      final scheduled = calls.where((c) => c.method == 'remind').toList();
      expect(scheduled, hasLength(2));
      expect(scheduled.last.arguments['account'], 'member:42');
      expect(scheduled.last.arguments['id'], 1);
      expect(
        scheduled.last.arguments['at'],
        DateTime(now.year, now.month, now.day + 1, 9).millisecondsSinceEpoch,
      );

      calls.clear();
      await press(tester, 'Cancel reminder');
      expect(find.text('Project reminder cancelled.'), findsOneWidget);
      expect(find.textContaining('Reminder set for'), findsNothing);
      expect(calls.first.method, 'cancelReminder');
      expect(calls.first.arguments, {'account': 'member:42', 'id': 1});
      expect(calls.where((c) => c.method == 'requestNotifications'), isEmpty);
    });

    testWidgets('a denied permission does not schedule or show success', (
      tester,
    ) async {
      grant = false;
      await open(tester);
      await press(tester, 'In 10 minutes');
      expect(calls.map((c) => c.method), contains('requestNotifications'));
      expect(calls.where((c) => c.method == 'remind'), isEmpty);
      expect(find.textContaining('Check notification access.'), findsOneWidget);
      expect(find.textContaining('Reminder set for'), findsNothing);
      expect(find.text('Enable'), findsOneWidget);
    });

    testWidgets(
      'a device rejection allows retry and never confirms a failed cancellation',
      (tester) async {
        enabled = true;
        acceptChange = false;
        await open(tester);
        await press(tester, 'In 10 minutes');
        expect(calls.map((c) => c.method), contains('remind'));
        expect(
          find.textContaining('Check notification access.'),
          findsOneWidget,
        );
        expect(find.textContaining('Reminder set for'), findsNothing);

        acceptChange = true;
        await press(tester, 'In 10 minutes');
        expect(find.textContaining('Reminder set for'), findsOneWidget);
        acceptChange = false;
        await press(tester, 'Cancel reminder');
        expect(
          find.textContaining('Check notification access.'),
          findsOneWidget,
        );
        expect(find.text('Project reminder cancelled.'), findsNothing);
      },
    );

    testWidgets('a late permission response cannot schedule after disposal', (
      tester,
    ) async {
      permission = Completer<bool>();
      await open(tester);
      await tester.tap(find.text('In 10 minutes'));
      await tester.pump();
      expect(calls.last.method, 'requestNotifications');

      await tester.pumpWidget(const SizedBox.shrink());
      permission!.complete(true);
      await tester.pumpAndSettle();
      expect(calls.where((c) => c.method == 'remind'), isEmpty);
      expect(tester.takeException(), isNull);
    });
  }, skip: kIsWeb);
}
