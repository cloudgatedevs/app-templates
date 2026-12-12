import 'package:cloudgate_mobile/cloudgate_mobile.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('DeviceReminders native channel', () {
    const channel = MethodChannel('cloudgate_mobile/notifications');
    final messenger =
        TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger;
    final calls = <MethodCall>[];
    late DeviceReminders reminders;
    late DateTime tomorrow;

    setUp(() {
      calls.clear();
      reminders = DeviceReminders(account: 'workspace:42');
      tomorrow = DateTime.now().add(const Duration(days: 1));
      messenger.setMockMethodCallHandler(channel, (call) async {
        calls.add(call);
        return true;
      });
    });

    tearDown(() {
      reminders.dispose();
      messenger.setMockMethodCallHandler(channel, null);
    });

    test(
      'checking access never prompts and the user can decline the request',
      () async {
        messenger.setMockMethodCallHandler(channel, (call) async {
          calls.add(call);
          return false;
        });

        expect(await reminders.enabled(), isFalse);
        expect(calls.single.method, 'status');
        expect(await reminders.requestPermission(), isFalse);
        expect(calls.map((c) => c.method), ['status', 'requestNotifications']);
        expect(calls.map((c) => c.arguments), everyElement(isNull));
      },
    );

    test(
      'rescheduling preserves the identifier and changes the epoch deadline',
      () async {
        const id = 4294967297;
        final later = tomorrow.add(const Duration(hours: 1));
        expect(await reminders.requestPermission(), isTrue);
        expect(await reminders.schedule(id, tomorrow), isTrue);
        expect(await reminders.schedule(id, later), isTrue);

        expect(calls.map((c) => c.method), [
          'requestNotifications',
          'remind',
          'remind',
        ]);
        for (final (index, deadline) in [tomorrow, later].indexed) {
          expect(calls[index + 1].arguments, {
            'account': 'workspace:42',
            'id': id,
            'at': deadline.millisecondsSinceEpoch,
            'title': 'Reminder',
            'body': 'Open the app to review.',
          });
        }
      },
    );

    test('two accounts can use the same ID and cancel independently', () async {
      final other = DeviceReminders(account: 'workspace:43');
      addTearDown(other.dispose);
      expect(await reminders.schedule(7, tomorrow), isTrue);
      expect(await other.schedule(7, tomorrow), isTrue);
      expect(await other.cancel(7), isTrue);
      expect(await reminders.cancelAll(), isTrue);

      expect(calls.map((c) => c.method), [
        'remind',
        'remind',
        'cancelReminder',
        'cancelAll',
      ]);
      expect(calls[0].arguments['account'], 'workspace:42');
      expect(calls[1].arguments['account'], 'workspace:43');
      expect(calls[2].arguments, {'account': 'workspace:43', 'id': 7});
      expect(calls[3].arguments, {'account': 'workspace:42'});
    });

    test('invalid scope, IDs and deadlines never reach the device', () async {
      expect(() => DeviceReminders(account: '  '), throwsArgumentError);
      for (final id in [-1, 0]) {
        expect(await reminders.cancel(id), isFalse);
        expect(await reminders.schedule(id, tomorrow), isFalse);
      }
      expect(
        await reminders.schedule(
          1,
          DateTime.now().subtract(const Duration(minutes: 1)),
        ),
        isFalse,
      );
      expect(calls, isEmpty);
    });

    test(
      'failed, unavailable and rejected device operations return false',
      () async {
        messenger.setMockMethodCallHandler(channel, (call) async {
          if (call.method == 'remind')
            throw PlatformException(code: 'unavailable');
          return false;
        });
        expect(await reminders.schedule(1, tomorrow), isFalse);
        expect(await reminders.cancel(1), isFalse);
        expect(await reminders.cancelAll(), isFalse);

        messenger.setMockMethodCallHandler(channel, null);
        expect(await reminders.enabled(), isFalse);
        expect(await reminders.requestPermission(), isFalse);
      },
    );

    test(
      'disposing blocks future calls and leaves existing OS reminders intact',
      () async {
        expect(await reminders.schedule(3, tomorrow), isTrue);
        reminders.dispose();

        expect(await reminders.enabled(), isFalse);
        expect(await reminders.requestPermission(), isFalse);
        expect(await reminders.schedule(4, tomorrow), isFalse);
        expect(await reminders.cancel(3), isFalse);
        expect(await reminders.cancelAll(), isFalse);
        expect(calls.single.method, 'remind');
      },
    );
  }, skip: kIsWeb);
}
