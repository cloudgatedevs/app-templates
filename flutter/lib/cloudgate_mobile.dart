import 'package:cupertino_ui/cupertino_ui.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';

import 'src/device_reminders.dart';
import 'src/notification_inbox.dart';
import 'src/cloudgate_push.dart';

export 'src/device_reminders.dart';
export 'src/notification_inbox.dart';
export 'src/cloudgate_push.dart';
part 'src/notification_widgets.dart';

const _package = 'cloudgate_mobile';

ThemeData mobileTheme(
  Brightness brightness, {
  Color accent = const Color(0xffffc642),
}) {
  final dark = brightness == Brightness.dark;
  final paper = dark ? const Color(0xff191815) : const Color(0xfffffcf7);
  final ink = dark ? const Color(0xfffff8eb) : const Color(0xff1a1814);
  final colors = ColorScheme.fromSeed(seedColor: accent, brightness: brightness)
      .copyWith(
        surface: paper,
        onSurface: ink,
        primary: ink,
        onPrimary: paper,
        secondaryContainer: dark
            ? Color.lerp(ink, accent, .92)!.withValues(alpha: .19)
            : Color.lerp(Colors.white, accent, .27),
        onSecondaryContainer: ink,
        tertiary: accent,
        outlineVariant: ink.withValues(alpha: .12),
      );
  return ThemeData(
    colorScheme: colors,
    scaffoldBackgroundColor: paper,
    useMaterial3: true,
    fontFamily: 'DM Sans',
    package: _package,
    dividerTheme: DividerThemeData(
      color: colors.outlineVariant,
      thickness: 1,
      space: 1,
    ),
    appBarTheme: AppBarTheme(
      backgroundColor: paper,
      foregroundColor: ink,
      centerTitle: false,
      scrolledUnderElevation: 0,
      titleTextStyle: editorial(30, ink),
    ),
    inputDecorationTheme: const InputDecorationTheme(
      border: OutlineInputBorder(
        borderRadius: BorderRadius.all(Radius.circular(16)),
      ),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        minimumSize: const Size(48, 50),
        textStyle: const TextStyle(
          fontFamily: 'DM Sans',
          package: _package,
          fontSize: 16,
          fontWeight: FontWeight.w600,
        ),
      ),
    ),
    snackBarTheme: const SnackBarThemeData(behavior: SnackBarBehavior.floating),
  );
}

TextStyle editorial(double size, [Color? color]) => TextStyle(
  fontFamily: 'DM Serif Display',
  package: _package,
  fontSize: size,
  letterSpacing: -size * .026,
  fontWeight: FontWeight.w400,
  height: 1.1,
  color: color,
);

bool reduceMotion(BuildContext context) =>
    MediaQuery.disableAnimationsOf(context) ||
    MediaQuery.accessibleNavigationOf(context);

Future<T?> openPage<T>(BuildContext context, WidgetBuilder builder) {
  final Route<T> route = reduceMotion(context)
      ? PageRouteBuilder<T>(
          transitionDuration: Duration.zero,
          reverseTransitionDuration: Duration.zero,
          pageBuilder: (context, animation, secondary) => builder(context),
        )
      : Theme.of(context).platform == TargetPlatform.iOS
      ? CupertinoPageRoute<T>(builder: builder)
      : MaterialPageRoute<T>(builder: builder);
  return Navigator.of(context).push<T>(route);
}

class MobileTab {
  const MobileTab(this.label, this.icon, this.page);
  final String label;
  final IconData icon;
  final Widget page;
}

/// Tab pages keep their own navigation and scroll state. The caller owns selection.
class MobileShell extends StatefulWidget {
  const MobileShell({
    super.key,
    required this.tabs,
    required this.index,
    required this.onSelect,
    this.maxWidth = 640,
  }) : assert(tabs.length >= 2 && tabs.length <= 5),
       assert(index >= 0 && index < tabs.length);
  final List<MobileTab> tabs;
  final int index;
  final ValueChanged<int> onSelect;
  final double maxWidth;
  @override
  State<MobileShell> createState() => _MobileShellState();
}

class _MobileShellState extends State<MobileShell>
    with SingleTickerProviderStateMixin {
  late final AnimationController _motion = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 280),
    value: 1,
  );
  late final Animation<double> _curve = _motion.drive(
    CurveTween(curve: Curves.easeOutCubic),
  );
  double direction = 1;
  @override
  void didUpdateWidget(MobileShell oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.index != widget.index) {
      direction = widget.index > oldWidget.index ? 1 : -1;
      if (reduceMotion(context)) {
        _motion.value = 1;
      } else {
        _motion.forward(from: 0);
      }
    }
  }

  @override
  void dispose() {
    _motion.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final c = Theme.of(context).colorScheme;
    final duration = reduceMotion(context)
        ? Duration.zero
        : const Duration(milliseconds: 230);
    return Scaffold(
      body: Center(
        child: ConstrainedBox(
          constraints: BoxConstraints(maxWidth: widget.maxWidth),
          child: FadeTransition(
            opacity: _curve,
            child: SlideTransition(
              position: Tween(
                begin: Offset(.06 * direction, 0),
                end: Offset.zero,
              ).animate(_curve),
              child: IndexedStack(
                index: widget.index,
                sizing: StackFit.expand,
                children: [
                  for (var i = 0; i < widget.tabs.length; i++)
                    TickerMode(
                      enabled: i == widget.index,
                      child: widget.tabs[i].page,
                    ),
                ],
              ),
            ),
          ),
        ),
      ),
      bottomNavigationBar: DecoratedBox(
        decoration: BoxDecoration(
          border: Border(top: BorderSide(color: c.outlineVariant)),
        ),
        child: SafeArea(
          top: false,
          minimum: const EdgeInsets.only(bottom: 4),
          child: Align(
            heightFactor: 1,
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 640),
              child: Row(
                children: [
                  for (var i = 0; i < widget.tabs.length; i++)
                    Expanded(
                      child: Semantics(
                        selected: i == widget.index,
                        button: true,
                        child: InkResponse(
                          onTap: () {
                            if (i != widget.index) {
                              HapticFeedback.selectionClick();
                              widget.onSelect(i);
                            }
                          },
                          containedInkWell: true,
                          highlightShape: BoxShape.rectangle,
                          child: Padding(
                            padding: const EdgeInsets.symmetric(vertical: 10),
                            child: Column(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Stack(
                                  alignment: Alignment.center,
                                  children: [
                                    AnimatedContainer(
                                      duration: duration,
                                      width: i == widget.index ? 24 : 0,
                                      height: 24,
                                      decoration: BoxDecoration(
                                        shape: BoxShape.circle,
                                        color: c.tertiary.withValues(
                                          alpha: .76,
                                        ),
                                      ),
                                    ),
                                    Icon(
                                      widget.tabs[i].icon,
                                      size: 26,
                                      color: i == widget.index
                                          ? c.onSurface
                                          : c.onSurfaceVariant,
                                    ),
                                  ],
                                ),
                                const SizedBox(height: 3),
                                Text(
                                  widget.tabs[i].label,
                                  textAlign: TextAlign.center,
                                  style: TextStyle(
                                    fontSize: 12.5,
                                    fontWeight: i == widget.index
                                        ? FontWeight.w700
                                        : FontWeight.w500,
                                    color: i == widget.index
                                        ? c.onSurface
                                        : c.onSurfaceVariant,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ),
                    ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
