import 'dart:async';
import 'dart:ui' show AppLifecycleState;

import 'package:cloudgate_mobile/src/cloudgate_push.dart';
import 'package:cloudgate_mobile/src/device_reminders.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';

typedef _Fields = Map<String, dynamic>;

const _android = {'platform': 'android', 'appId': 'dev.example.notes'};
const _status = 'notifications/push/status';
const _register = 'notifications/push/register';
const _unregister = 'notifications/push/unregister';
const _device = 'fixture-device:Ab0._-';

class _Fake {
  final calls = <MethodCall>[];
  final posts = <(String, _Fields)>[];
  final status = <String, dynamic>{
    ..._android,
    'configured': true,
    'enabled': false,
    'allowed': true,
  };
  String token = _device;
  bool server = true;
  bool grant = true;
  bool offline = false;
  Completer<bool>? permission;
  Completer<String>? activation;
  Completer<_Fields>? registration;

  Future<Object?> native(MethodCall call) async {
    calls.add(call);
    switch (call.method) {
      case 'status':
        return status;
      case 'requestNotifications':
        return permission?.future ?? grant;
      case 'enable':
        status['enabled'] = true;
        return activation?.future ?? token;
      case 'token':
        return status['enabled'] == true ? token : null;
      case 'disable':
        status['enabled'] = false;
        return true;
      default:
        throw MissingPluginException();
    }
  }

  Future<_Fields> post(String route, _Fields fields) async {
    posts.add((route, fields));
    if (offline) throw StateError('offline');
    switch (route) {
      case _status:
        return {'configured': server};
      case _register:
        if (registration != null) return registration!.future;
        return {'registered': true};
      case _unregister:
        return {'unregistered': true};
      default:
        throw UnsupportedError(route);
    }
  }

  Iterable<String> get methods => calls.map((call) => call.method);
  Iterable<String> get routes => posts.map((post) => post.$1);
}

void main() {
  final binding = TestWidgetsFlutterBinding.ensureInitialized();
  final messenger =
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger;
  const channel = MethodChannel('cloudgate_mobile/push');
  late _Fake fake;
  late DeviceReminders reminders;
  late CloudgatePush push;
  late TargetPlatform? originalPlatform;

  Future<void> tokenChanged() async {
    await messenger.handlePlatformMessage(
      channel.name,
      channel.codec.encodeMethodCall(const MethodCall('tokenChanged')),
      null,
    );
  }

  setUp(() {
    originalPlatform = debugDefaultTargetPlatformOverride;
    debugDefaultTargetPlatformOverride = TargetPlatform.android;
    fake = _Fake();
    messenger.setMockMethodCallHandler(channel, fake.native);
    messenger.setMockMethodCallHandler(DeviceReminders.channel, fake.native);
    reminders = DeviceReminders(account: 'workspace:42');
    push = CloudgatePush(reminders: reminders, post: fake.post);
  });

  tearDown(() {
    push.dispose();
    reminders.dispose();
    messenger.setMockMethodCallHandler(channel, null);
    messenger.setMockMethodCallHandler(DeviceReminders.channel, null);
    debugDefaultTargetPlatformOverride = originalPlatform;
  });

  test('unsupported desktop does no native or network work', () async {
    debugDefaultTargetPlatformOverride = TargetPlatform.windows;
    expect(push.supported, isFalse);
    await push.start();
    await push.refresh();
    expect(await push.enable(), isFalse);
    expect(await push.disable(), isTrue);
    expect(fake.calls, isEmpty);
    expect(fake.posts, isEmpty);
  });

  test(
    'unconfigured mobile stays visible without prompting or fetching tokens',
    () async {
      fake.status['configured'] = false;
      await push.start();
      expect(push.supported, isTrue);
      expect(push.configured, isFalse);
      expect(fake.posts, isEmpty);
      fake.status['configured'] = true;
      fake.server = false;
      await push.refresh();
      expect(push.configured, isFalse);
      expect(push.failed, isFalse);
      expect(await push.enable(), isFalse);
      expect(fake.methods, ['status', 'status']);
      expect(fake.routes, [_status]);
    },
  );

  test(
    'a gesture requests permission before registering and disable unregisters',
    () async {
      await push.start();
      await push.start();
      expect(push.configured, isTrue);
      expect(push.enabled, isFalse);
      expect(fake.methods, ['status']);
      expect(await push.enable(), isTrue);
      expect(push.enabled, isTrue);
      expect(await push.disable(), isTrue);
      expect(push.enabled, isFalse);
      expect(push.failed, isFalse);
      expect(fake.methods, [
        'status',
        'requestNotifications',
        'enable',
        'disable',
      ]);
      for (final call in fake.calls.where(
        (call) => call.method != 'requestNotifications',
      )) {
        expect(call.arguments, {'account': reminders.account});
      }
      final device = {..._android, 'token': _device};
      expect(fake.routes, [_status, _register, _unregister]);
      expect(fake.posts.map((post) => post.$2), [_android, device, device]);
    },
  );

  for (final env in ['sbx', 'prod']) {
    test('direct IdP sends only the iOS app and token for $env', () async {
      debugDefaultTargetPlatformOverride = TargetPlatform.iOS;
      fake.status.addAll({'platform': 'ios', 'enabled': true});
      fake.token = 'Ab01' * 16;
      final direct = CloudgatePush.idp(
        reminders: reminders,
        post: fake.post,
        production: env == 'prod',
      );
      addTearDown(direct.dispose);
      await direct.start();
      expect(direct.supported, isTrue);
      expect(direct.enabled, isTrue);
      expect(await direct.disable(), isTrue);
      expect(fake.methods, ['status', 'token', 'disable']);
      final app = {..._android, 'platform': 'ios', 'environment': env};
      final device = {...app, 'token': fake.token};
      expect(fake.posts.map((post) => post.$2), [app, device, device]);
    });
  }

  test(
    'revoked OS access or permission denial never registers a device',
    () async {
      fake.status.addAll({'enabled': true, 'allowed': false});
      fake.grant = false;
      await push.start();
      expect(push.subscribed, isTrue);
      expect(push.enabled, isFalse);
      expect(await push.enable(), isFalse);
      expect(push.failed, isTrue);
      expect(fake.methods, ['status', 'requestNotifications']);
      expect(fake.routes, [_status]);
      expect(await push.disable(), isTrue);
      expect(fake.routes.last, _unregister);
      expect(fake.status['enabled'], isFalse);
    },
  );

  test(
    'network errors roll back a new opt-in and allow explicit retry',
    () async {
      await push.start();
      fake.offline = true;
      expect(await push.enable(), isFalse);
      expect(push.failed, isTrue);
      expect(push.enabled, isFalse);
      expect(fake.status['enabled'], isFalse);
      fake.offline = false;
      await tokenChanged();
      expect(fake.routes, [_status, _register, _status]);
      expect(await push.enable(), isTrue);
      expect(push.failed, isFalse);
      fake.offline = true;
      expect(await push.disable(), isFalse);
      expect(push.retryRemoval, isTrue);
      expect(fake.status['enabled'], isFalse);
      expect(push.enabled, isFalse);
      expect(push.failed, isTrue);
      fake.offline = false;
      expect(await push.disable(), isTrue);
      expect(fake.routes.where((op) => op == _unregister), hasLength(2));
      expect(push.retryRemoval, isFalse);
    },
  );

  test(
    'token changes and resume refresh an existing opt-in without prompting',
    () async {
      binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
      fake.status['enabled'] = true;
      await push.start();
      fake.token = 'rotated-device-token-01';
      await tokenChanged();
      expect(fake.posts.last.$2['token'], fake.token);
      binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
      binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
      await Future<void>.delayed(Duration.zero);
      expect(fake.routes, [
        _status,
        _register,
        _status,
        _register,
        _status,
        _register,
      ]);
      expect(fake.methods, isNot(contains('requestNotifications')));
      expect(await push.disable(), isTrue);
      expect(fake.posts.last.$2['token'], fake.token);
    },
  );

  test(
    'sign-out during a permission dialog suppresses the late decision',
    () async {
      await push.start();
      final prompt = fake.permission = Completer<bool>();
      final enabling = push.enable();
      expect(push.busy, isTrue);
      expect(await push.enable(), isFalse);
      expect(await push.disable(), isTrue);
      prompt.complete(true);
      expect(await enabling, isFalse);
      expect(push.enabled, isFalse);
      expect(fake.methods, isNot(contains('enable')));
      expect(fake.routes, [_status]);
    },
  );

  test(
    'existing opt-in can be disabled even if the provider is unavailable',
    () async {
      fake.status['enabled'] = true;
      fake.server = false;
      await push.start();
      expect(push.configured, isFalse);
      expect(push.enabled, isTrue);
      expect(fake.routes, [_status]);
      fake.offline = true;
      expect(await push.disable(), isFalse);
      expect(fake.status['enabled'], isFalse);
      fake.offline = false;
      expect(await push.disable(), isTrue);
      expect(fake.routes, [_status, _unregister, _unregister]);
    },
  );

  test(
    'token changes during registration cause a single follow-up sync',
    () async {
      await push.start();
      final registering = fake.registration = Completer<_Fields>();
      final enabling = push.enable();
      await Future<void>.delayed(Duration.zero);
      fake.token = 'rotated-device-token-02';
      await tokenChanged();
      await tokenChanged();
      expect(fake.routes, [_status, _register]);
      registering.complete({'registered': true});
      expect(await enabling, isTrue);
      await Future<void>.delayed(Duration.zero);
      expect(fake.routes, [_status, _register, _status, _register]);
      expect(fake.posts.last.$2['token'], fake.token);
      expect(
        fake.methods.where((method) => method == 'requestNotifications'),
        hasLength(1),
      );
    },
  );

  test('a native activation finishing after opt-out cannot register', () async {
    await push.start();
    final activation = fake.activation = Completer<String>();
    final enabling = push.enable();
    await Future<void>.delayed(Duration.zero);
    expect(fake.methods.last, 'enable');
    expect(await push.disable(), isTrue);
    activation.complete(_device);
    expect(await enabling, isFalse);
    expect(fake.routes, isNot(contains(_register)));
    expect(fake.status['enabled'], isFalse);
  });

  test(
    'sign-out disables locally before waiting for a pending registration',
    () async {
      await push.start();
      final registering = fake.registration = Completer<_Fields>();
      final enabling = push.enable();
      await Future<void>.delayed(Duration.zero);
      expect(fake.routes.last, _register);
      final stopping = push.disable();
      final concurrent = push.disable();
      await Future<void>.delayed(Duration.zero);
      expect(fake.status['enabled'], isFalse);
      expect(fake.routes, [_status, _register]);
      await tokenChanged();
      registering.complete({'registered': true});
      expect(await enabling, isFalse);
      expect(await stopping, isTrue);
      expect(await concurrent, isTrue);
      expect(push.enabled, isFalse);
      expect(push.busy, isFalse);
      expect(fake.routes, [_status, _register, _unregister]);
    },
  );

  test('session expiry detaches listeners without opting out or accepting late replies', () async {
    final controller = CloudgatePush(reminders: reminders, post: fake.post);
    fake.status['enabled'] = true;
    final registering = fake.registration = Completer<_Fields>();
    final starting = controller.start();
    await Future<void>.delayed(Duration.zero);
    expect(fake.routes.last, _register);
    controller.dispose();
    registering.complete({'registered': true});
    await starting;
    await tokenChanged();
    await controller.refresh();
    expect(fake.status['enabled'], isTrue);
    expect(fake.routes, [_status, _register]);
    expect(fake.methods, ['status', 'token']);
  });
}
