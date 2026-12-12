import 'dart:js_interop';

@JS('Notification.permission')
external JSString get _permission;
@JS('Notification.requestPermission')
external JSPromise<JSString> _request();
@JS('document.hidden')
external bool get _hidden;

@JS('Notification')
extension type _Notification._(JSObject _) implements JSObject {
  external _Notification(JSString title, JSObject options);
}

bool enabled() {
  try {
    return _permission.toDart == 'granted';
  } catch (_) {
    return false;
  }
}

Future<bool> requestPermission() async {
  try {
    if (_permission.toDart == 'default') await _request().toDart;
    return enabled();
  } catch (_) {
    return false;
  }
}

void present(String title, String body) {
  try {
    if (enabled() && _hidden) {
      _Notification(title.toJS, {'body': body}.jsify() as JSObject);
    }
  } catch (_) {
    /* The in-app callback still runs. */
  }
}
