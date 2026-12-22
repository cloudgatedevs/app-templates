import 'dart:convert';
import 'dart:js_interop';

@JS('cloudgateFieldNotes.call')
external JSPromise<JSString> _call(JSString operation, JSString json);

@JS('window.addEventListener')
external void _listen(JSString event, JSFunction callback);

@JS('window.removeEventListener')
external void _remove(JSString event, JSFunction callback);

Future<Map<String, dynamic>> call(
  String operation,
  Map<String, dynamic> fields,
) async {
  // Start the JS call synchronously so a permission request keeps its user gesture.
  final result = await _call(operation.toJS, jsonEncode(fields).toJS).toDart;
  return jsonDecode(result.toDart) as Map<String, dynamic>;
}

void Function() watchSession(void Function() changed) {
  final event = 'cloudgate-session-changed'.toJS;
  final handler = ((JSAny? _) => changed()).toJS;
  _listen(event, handler);
  return () => _remove(event, handler);
}
