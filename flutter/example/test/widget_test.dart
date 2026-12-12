import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile_starter/main.dart';

void main() {
  testWidgets('reader and shelves share bookmarks', (tester) async {
    await tester.pumpWidget(const FieldNotes());
    await tester.tap(find.text('First light'));
    await tester.pumpAndSettle();
    final paragraph = find.textContaining('Choose a familiar corner');
    // The illustrated cover fills the first viewport on a landscape device.
    await tester.scrollUntilVisible(paragraph, 150);
    expect(paragraph, findsOneWidget);

    await tester.tap(find.byTooltip('Save First light'));
    await tester.pumpAndSettle();
    await tester.pageBack();
    await tester.pumpAndSettle();
    expect(find.byTooltip('Remove First light'), findsOneWidget);

    await tester.tap(find.text('Saved'));
    await tester.pumpAndSettle();
    expect(find.text('Bookmarks'), findsOneWidget);
    expect(find.text('First light'), findsOneWidget);
    expect(find.text('The quiet hour'), findsNothing);
    await tester.tap(find.byTooltip('Remove First light'));
    await tester.pumpAndSettle();
    expect(find.text('Save a note for later'), findsOneWidget);

    await tester.tap(find.text('Explore'));
    await tester.pumpAndSettle();
    expect(find.byTooltip('Save First light'), findsOneWidget);
  });

  testWidgets('theme switches and reduced motion skips hero transitions', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(360, 740);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    tester.binding.platformDispatcher.accessibilityFeaturesTestValue =
        const FakeAccessibilityFeatures(disableAnimations: true);
    addTearDown(
      tester.binding.platformDispatcher.clearAccessibilityFeaturesTestValue,
    );

    await tester.pumpWidget(const FieldNotes());
    await tester.tap(find.byTooltip('Use dark theme'));
    await tester.pumpAndSettle();
    expect(
      Theme.of(tester.element(find.text('Field notes'))).brightness,
      Brightness.dark,
    );
    expect(find.byTooltip('Use light theme'), findsOneWidget);
    expect(find.byType(Hero), findsNothing);
    await tester.tap(find.text('First light'));
    await tester.pumpAndSettle();
    expect(find.textContaining('Choose a familiar corner'), findsOneWidget);
  });
}
