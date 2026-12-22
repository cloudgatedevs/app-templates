import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile_starter/main.dart';

class _Bridge {
  String? current;
  bool configured = true, read = false, enabled = false, failPush = false;
  final requests = <String>[];

  Future<Map<String, dynamic>> call(
    String operation,
    Map<String, dynamic> input,
  ) async {
    requests.add(operation);
    if (operation == 'session') {
      return {
        'configured': configured,
        'user': current == null
            ? null
            : {'id': current, 'name': 'Member $current'},
      };
    }
    if (operation == 'signIn') {
      current = '1';
      return {};
    }
    expect(input['userId'], current);
    switch (operation) {
      case 'signOut':
        current = null;
        return {};
      case 'pushStatus':
      case 'enablePush':
      case 'disablePush':
        if (failPush) throw StateError('Offline');
        if (operation == 'enablePush') enabled = true;
        if (operation == 'disablePush') enabled = false;
        return {'enabled': enabled, 'available': true};
      case 'unreadCount':
        return {'unreadCount': read ? 0 : 1};
      case 'read':
        expect(input['id'], 'notice');
        read = true;
        return {'read': true};
      case 'list':
        expect(input['skip'], 0);
        expect(input['take'], 25);
        expect(input['unreadOnly'], false);
        return {
          'totalCount': 1,
          'items': [
            {
              'id': 'notice',
              'title': 'Update for $current',
              'body': 'Private message',
              'creationTime': '2026-12-22T12:00:00Z',
              'isRead': read,
            },
          ],
        };
      default:
        fail('Unexpected operation $operation');
    }
  }
}

void main() {
  Future<void> press(WidgetTester tester, String label) async {
    final control = find.text(label);
    await tester.ensureVisible(control);
    await tester.tap(control);
    await tester.pumpAndSettle();
  }

  testWidgets(
    'public web demo displays and saves projects on desktop without a session',
    (tester) async {
      tester.view.physicalSize = const Size(1440, 1000);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      final bridge = _Bridge()..configured = false;
      await tester.pumpWidget(BrowserStarterApp(call: bridge.call));
      await tester.pumpAndSettle();
      expect(
        tester.getCenter(find.text('Website refresh')).dx,
        greaterThan(tester.getCenter(find.text('App design')).dx),
      );
      await tester.tap(find.byTooltip('Save App design'));
      await tester.pumpAndSettle();
      await press(tester, 'Saved');
      expect(find.text('App design'), findsOneWidget);
      await press(tester, 'Profile');
      expect(find.textContaining('without signing in'), findsOneWidget);
      expect(find.text('Sign in'), findsNothing);
      expect(bridge.requests, ['session']);
    },
  );

  testWidgets(
    'phone account checks alerts silently and changes them on explicit taps',
    (tester) async {
      tester.view.physicalSize = const Size(320, 680);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      final bridge = _Bridge();
      await tester.pumpWidget(BrowserStarterApp(call: bridge.call));
      await tester.pumpAndSettle();
      await press(tester, 'Profile');
      await press(tester, 'Sign in');
      expect(find.text('Member 1'), findsOneWidget);
      expect(bridge.requests, contains('pushStatus'));
      expect(bridge.requests, isNot(contains('enablePush')));
      expect(bridge.requests, isNot(contains('list')));
      await press(tester, 'Turn on alerts');
      expect(bridge.enabled, isTrue);
      await press(tester, 'Turn off alerts');
      expect(bridge.enabled, isFalse);
      await press(tester, 'Open inbox (1 unread)');
      expect(find.text('Update for 1'), findsOneWidget);
      await press(tester, 'Mark as read');
      expect(bridge.read, isTrue);
      expect(find.text('Mark as read'), findsNothing);
      await tester.pageBack();
      await tester.pumpAndSettle();
      await press(tester, 'Sign out');
      expect(find.text('Sign in'), findsOneWidget);
      expect(find.text('Member 1'), findsNothing);
    },
  );

  testWidgets(
    'push link opens the inbox and session expiry removes its route',
    (tester) async {
      final bridge = _Bridge()..current = '7';
      VoidCallback? changed;
      await tester.pumpWidget(
        BrowserStarterApp(
          call: bridge.call,
          openInbox: true,
          watchSession: (update) {
            changed = update;
            return () => changed = null;
          },
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text('Cloudgate inbox'), findsOneWidget);
      expect(find.text('Update for 7'), findsOneWidget);
      bridge.current = null;
      changed!();
      await tester.pumpAndSettle();
      expect(find.text('Private message'), findsNothing);
      expect(find.text('Sign in'), findsOneWidget);
      await tester.pumpWidget(const SizedBox.shrink());
      expect(changed, isNull);
    },
  );

  testWidgets('push setup errors leave the inbox usable and can be retried', (
    tester,
  ) async {
    final bridge = _Bridge()
      ..current = '9'
      ..failPush = true;
    await tester.pumpWidget(BrowserStarterApp(call: bridge.call));
    await tester.pumpAndSettle();
    await press(tester, 'Profile');
    expect(find.text('Open inbox (1 unread)'), findsOneWidget);
    bridge.failPush = false;
    await press(tester, 'Retry browser alerts');
    expect(find.text('Turn on alerts'), findsOneWidget);
    await tester.pumpWidget(const SizedBox.shrink());
  });
}
