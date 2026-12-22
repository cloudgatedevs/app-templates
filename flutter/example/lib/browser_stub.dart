// Native builds use the original StarterApp entry without a browser session.
Future<Map<String, dynamic>> call(
  String operation,
  Map<String, dynamic> fields,
) => throw UnsupportedError('Browser integration requires Flutter Web.');

void Function() watchSession(void Function() changed) => () {};
