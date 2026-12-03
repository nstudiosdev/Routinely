import 'package:material_ui/material_ui.dart';

/// Design tokens — the single source of truth for the app's visual language.
///
/// Palette derived from the product's design-system research (sage neutrals +
/// calm teal) under Operate-mode rules: restrained color (neutrals + one
/// accent), a fixed type scale, and a 4/8dp spacing rhythm. Components must
/// consume these tokens; no ad-hoc hex values per screen.
abstract final class AppColors {
  // Surfaces
  static const background = Color(0xFFF5F5F0); // warm sage ground
  static const surface = Color(0xFFFFFFFF); // cards, panels
  static const surfaceAlt = Color(0xFFF6F6F7); // secondary neutral layer

  // Content
  static const foreground = Color(0xFF0F172A); // primary ink (≈16:1 on bg)
  static const mutedForeground = Color(0xFF475569); // secondary (≈7:1 on bg)
  static const border = Color(0xFFEDEEEF);

  // Accent — teal, used for primary actions, focus and state only.
  // accentStrong carries white text at ≥4.5:1; accent is the graphic tone (≥3:1).
  static const accent = Color(0xFF0891B2);
  static const accentStrong = Color(0xFF0E7490);
  static const onAccent = Color(0xFFFFFFFF);
  static const accentTint = Color(0xFFE6F5F8); // accent at ~10% over surface

  // States
  static const destructive = Color(0xFFDC2626);
  static const destructiveTint = Color(0xFFFEECEC);

  // Google sign-in button (Google brand spec: white, #DADCE0 border, dark text)
  static const googleSurface = Color(0xFFFFFFFF);
  static const googleBorder = Color(0xFFDADCE0);
  static const googleText = Color(0xFF1F1F1F);
  static const googleHover = Color(0xFFF8F9FA);
  static const googlePressed = Color(0xFFF1F3F4);
}

/// 4/8dp spacing rhythm; tiers: xs–xxl (component → section hierarchy).
abstract final class AppSpacing {
  static const xs = 4.0;
  static const sm = 8.0;
  static const md = 16.0;
  static const lg = 24.0;
  static const xl = 32.0;
  static const xxl = 48.0;
}

/// Corner radii: cards 12–16px; pills reserved for small controls.
abstract final class AppRadius {
  static const sm = 8.0;
  static const md = 12.0;
  static const lg = 16.0;
}

/// One elevation declaration per surface: either border or shadow, never both.
abstract final class AppElevation {
  static const cardShadow = BoxShadow(
    color: Color(0x140F172A), // ink at 8%
    offset: Offset(0, 8),
    blurRadius: 24,
    spreadRadius: 0,
  );
}

/// Fixed type scale (no fluid sizing in product UI), ratio ≈1.15, base 16px.
abstract final class AppTypography {
  static const display = TextStyle(
    fontSize: 30,
    height: 1.25,
    fontWeight: FontWeight.w700,
    letterSpacing: -0.3,
    color: AppColors.foreground,
  );
  static const title = TextStyle(
    fontSize: 20,
    height: 1.3,
    fontWeight: FontWeight.w600,
    color: AppColors.foreground,
  );
  static const body = TextStyle(
    fontSize: 16,
    height: 1.5,
    fontWeight: FontWeight.w400,
    color: AppColors.foreground,
  );
  static const label = TextStyle(
    fontSize: 15,
    height: 1.2,
    fontWeight: FontWeight.w600,
    color: AppColors.foreground,
  );
  static const caption = TextStyle(
    fontSize: 13,
    height: 1.4,
    fontWeight: FontWeight.w400,
    color: AppColors.mutedForeground,
  );
}

/// Builds the app's light theme from the tokens above.
///
/// Light is the chosen scene: a daytime productivity tool on a warm sage ground.
/// (Dark theme is not established in the brief — add it from these same tokens
/// when the product asks for it.)
ThemeData buildAppTheme() {
  final base = ThemeData(useMaterial3: true, brightness: Brightness.light);

  return base.copyWith(
    colorScheme: ColorScheme.light(
      primary: AppColors.accentStrong,
      onPrimary: AppColors.onAccent,
      secondary: AppColors.accent,
      onSecondary: AppColors.onAccent,
      error: AppColors.destructive,
      onError: AppColors.onAccent,
      surface: AppColors.surface,
      onSurface: AppColors.foreground,
      outline: AppColors.border,
    ),
    scaffoldBackgroundColor: AppColors.background,
    textTheme: const TextTheme(
      displaySmall: AppTypography.display,
      titleLarge: AppTypography.title,
      bodyLarge: AppTypography.body,
      labelLarge: AppTypography.label,
      bodySmall: AppTypography.caption,
    ),
    appBarTheme: const AppBarTheme(
      backgroundColor: AppColors.background,
      foregroundColor: AppColors.foreground,
      surfaceTintColor: Colors.transparent,
      elevation: 0,
      scrolledUnderElevation: 0,
      titleTextStyle: AppTypography.title,
    ),
    // State vocabulary: accent drives focus/hover feedback everywhere.
    focusColor: AppColors.accent.withValues(alpha: 0.35),
    hoverColor: AppColors.accent.withValues(alpha: 0.12),
    // Primary action vocabulary reused by every screen (same shape everywhere).
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        backgroundColor: AppColors.accentStrong,
        foregroundColor: AppColors.onAccent,
        minimumSize: const Size(0, 48),
        padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg),
        textStyle: AppTypography.label,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(AppRadius.md),
        ),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        foregroundColor: AppColors.foreground,
        minimumSize: const Size(0, 48),
        padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg),
        textStyle: AppTypography.label,
        side: const BorderSide(color: AppColors.border),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(AppRadius.md),
        ),
      ),
    ),
  );
}
