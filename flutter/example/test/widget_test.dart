import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile_starter/main.dart';

void main() {
  testWidgets('saved projects stay in sync after edits', (tester) async {
    await tester.pumpWidget(const StarterApp());
    await tester.tap(find.byTooltip('Save App design'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Saved'));
    await tester.pumpAndSettle();
    expect(find.text('Saved projects'), findsOneWidget);
    expect(find.text('App design'), findsOneWidget);
    expect(find.text('Website refresh'), findsNothing);
    await tester.tap(find.text('App design'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextFormField), 'Prototype');
    await tester.tap(find.text('Completed'));
    await tester.tap(find.text('Save changes'));
    await tester.pumpAndSettle();
    expect(find.text('Prototype'), findsOneWidget);
    expect(find.text('Completed'), findsOneWidget);
    await tester.tap(find.byTooltip('Remove Prototype'));
    await tester.pumpAndSettle();
    expect(find.textContaining('Tap a bookmark'), findsOneWidget);
    await tester.tap(find.text('Home'));
    await tester.pumpAndSettle();
    expect(find.byTooltip('Save Prototype'), findsOneWidget);
    expect(find.text('3 in progress  ·  3 completed'), findsOneWidget);
  });

  testWidgets('new project validates the name and filters respond to changes', (
    tester,
  ) async {
    await tester.pumpWidget(const StarterApp());
    await tester.tap(find.text('New project'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextFormField), ' ');
    await tester.tap(find.text('Save changes'));
    await tester.pumpAndSettle();
    expect(find.text('Enter a project name'), findsOneWidget);
    await tester.enterText(find.byType(TextFormField), '  Launch plan  ');
    await tester.tap(find.text('Save changes'));
    await tester.pumpAndSettle();
    expect(find.text('Launch plan'), findsOneWidget);
    await tester.tap(find.widgetWithText(ChoiceChip, 'Completed'));
    await tester.pumpAndSettle();
    expect(find.text('Launch plan'), findsNothing);
    expect(find.text('Product launch'), findsOneWidget);
    await tester.tap(find.widgetWithText(ChoiceChip, 'In progress'));
    await tester.pumpAndSettle();
    expect(find.text('Product launch'), findsNothing);
    expect(find.text('Launch plan'), findsOneWidget);
  });

  testWidgets('theme switches and mobile tabs respect reduced motion', (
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

    await tester.pumpWidget(const StarterApp());
    await tester.tap(find.byTooltip('Use dark theme'));
    await tester.pumpAndSettle();
    expect(
      Theme.of(tester.element(find.text('Flutter App'))).brightness,
      Brightness.dark,
    );
    expect(find.byTooltip('Use light theme'), findsOneWidget);
    expect(tester.takeException(), isNull);
    await tester.tap(find.text('Saved'));
    await tester.pumpAndSettle();
    expect(find.text('Saved projects'), findsOneWidget);
  });
}
