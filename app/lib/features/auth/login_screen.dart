import 'package:material_ui/material_ui.dart';

import '../../core/api_client.dart';
import '../../core/theme.dart';

/// Google sign-in screen: brand header + one primary action.
///
/// The screen owns the sign-in lifecycle (idle → loading → error/idle) and
/// delegates the actual auth call to [signInWithGoogle] so tests can mock it.
class LoginScreen extends StatefulWidget {
  const LoginScreen({
    super.key,
    required this.signInWithGoogle,
    this.onSignedIn,
  });

  /// Usually `ApiClient.signInWithGoogle`.
  final Future<void> Function() signInWithGoogle;

  /// Called after a successful sign-in (session token stored).
  final VoidCallback? onSignedIn;

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

enum _SignInStatus { idle, loading, error }

class _LoginScreenState extends State<LoginScreen> {
  _SignInStatus _status = _SignInStatus.idle;
  String? _errorMessage;

  Future<void> _signIn() async {
    setState(() {
      _status = _SignInStatus.loading;
      _errorMessage = null;
    });
    try {
      await widget.signInWithGoogle();
      widget.onSignedIn?.call();
      // The parent normally swaps this screen out; if it doesn't (or the
      // callback is absent), return to idle instead of spinning forever.
      if (mounted) setState(() => _status = _SignInStatus.idle);
    } on SignInCancelledException {
      // The user dismissed the Google flow — quietly return to idle.
      if (mounted) setState(() => _status = _SignInStatus.idle);
    } on SessionExpiredException catch (error) {
      debugPrint('Sign-in failed: $error');
      if (mounted) {
        setState(() {
          _status = _SignInStatus.error;
          _errorMessage = 'Your session has expired. Sign in again to continue.';
        });
      }
    } catch (error) {
      // The user-facing copy stays generic; the real cause (e.g. the FedCM
      // timeout's config hints) goes to the console for E2E/production logs.
      debugPrint('Sign-in failed: $error');
      if (mounted) {
        setState(() {
          _status = _SignInStatus.error;
          _errorMessage = 'Sign-in failed. Check your connection and try again.';
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.symmetric(
              horizontal: AppSpacing.lg,
              vertical: AppSpacing.xl,
            ),
            child: ConstrainedBox(
              // Desktop widths: the column never stretches past this; the
              // sage ground and centered margins carry the rest.
              constraints: const BoxConstraints(maxWidth: 440),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  _buildBrandHeader(),
                  const SizedBox(height: AppSpacing.xl),
                  _buildSignInCard(),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildBrandHeader() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        // Decorative mark: the heading below carries the meaning.
        ExcludeSemantics(
          child: Container(
            width: 48,
            height: 48,
            decoration: BoxDecoration(
              color: AppColors.accentTint,
              borderRadius: BorderRadius.circular(AppRadius.md),
            ),
            child: const Icon(
              Icons.calendar_month_rounded,
              size: 26,
              color: AppColors.accentStrong,
            ),
          ),
        ),
        const SizedBox(height: AppSpacing.md),
        Semantics(
          header: true,
          child: const Text('Routine Creator', style: AppTypography.display),
        ),
        const SizedBox(height: AppSpacing.sm),
        Text(
          'Your tasks and constraints, turned into a weekly routine that fits.',
          style: AppTypography.body.copyWith(
            color: AppColors.mutedForeground,
          ),
        ),
      ],
    );
  }

  Widget _buildSignInCard() {
    return Container(
      padding: const EdgeInsets.all(AppSpacing.lg),
      decoration: const BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.all(Radius.circular(AppRadius.lg)),
        boxShadow: [AppElevation.cardShadow],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const Text('Sign in', style: AppTypography.title),
          const SizedBox(height: AppSpacing.xs),
          Text(
            'Continue with your Google account.',
            style: AppTypography.body.copyWith(
              color: AppColors.mutedForeground,
            ),
          ),
          const SizedBox(height: AppSpacing.lg),
          _GoogleSignInButton(
            loading: _status == _SignInStatus.loading,
            onPressed: _status == _SignInStatus.loading ? null : _signIn,
          ),
          if (_status == _SignInStatus.error && _errorMessage != null) ...[
            const SizedBox(height: AppSpacing.md),
            _ErrorBanner(message: _errorMessage!),
          ],
        ],
      ),
    );
  }
}

// Error state ------------------------------------------------------------------

/// Inline error under the sign-in button: names the problem, is announced to
/// assistive tech, and the button below stays available as the recovery path.
class _ErrorBanner extends StatelessWidget {
  const _ErrorBanner({required this.message});

  final String message;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      liveRegion: true,
      child: Container(
        padding: const EdgeInsets.symmetric(
          horizontal: AppSpacing.md,
          vertical: AppSpacing.sm,
        ),
        decoration: BoxDecoration(
          color: AppColors.destructiveTint,
          borderRadius: BorderRadius.circular(AppRadius.sm),
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Icon(
              Icons.error_outline,
              size: 20,
              color: AppColors.destructive,
            ),
            const SizedBox(width: AppSpacing.sm),
            Expanded(
              child: Text(message, style: AppTypography.body),
            ),
          ],
        ),
      ),
    );
  }
}

// Google sign-in button --------------------------------------------------------

/// Google-styled button (white surface, Google border, official G mark).
///
/// Keeps a fixed 48dp height across default/hover/pressed/loading so state
/// changes never shift layout; loading swaps the label for a spinner and
/// disables interaction.
class _GoogleSignInButton extends StatefulWidget {
  const _GoogleSignInButton({required this.loading, required this.onPressed});

  final bool loading;
  final VoidCallback? onPressed;

  @override
  State<_GoogleSignInButton> createState() => _GoogleSignInButtonState();
}

class _GoogleSignInButtonState extends State<_GoogleSignInButton> {
  bool _hovered = false;
  bool _pressed = false;

  Color get _background {
    if (widget.loading) return AppColors.googleSurface;
    if (_pressed) return AppColors.googlePressed;
    if (_hovered) return AppColors.googleHover;
    return AppColors.googleSurface;
  }

  @override
  Widget build(BuildContext context) {
    return Material(
      color: _background,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(AppRadius.md),
        side: const BorderSide(color: AppColors.googleBorder),
      ),
      child: InkWell(
        onTap: widget.loading ? null : widget.onPressed,
        onHover: (hovered) {
          if (!widget.loading) setState(() => _hovered = hovered);
        },
        onHighlightChanged: (pressed) => setState(() => _pressed = pressed),
        borderRadius: BorderRadius.circular(AppRadius.md),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 150),
          curve: Curves.easeOut,
          height: 48,
          alignment: Alignment.center,
          padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg),
          child: widget.loading
              ? Semantics(
                  label: 'Signing in',
                  child: SizedBox(
                    width: 18,
                    height: 18,
                    child: CircularProgressIndicator(
                      strokeWidth: 2,
                      color: AppColors.googleText,
                    ),
                  ),
                )
              : Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const _GoogleGLogo(size: 18),
                    const SizedBox(width: 12),
                    Text(
                      'Continue with Google',
                      style: AppTypography.label.copyWith(
                        color: AppColors.googleText,
                      ),
                    ),
                  ],
                ),
        ),
      ),
    );
  }
}

// Google "G" mark --------------------------------------------------------------
// The four-path Google G, transcribed from the official mark
// (viewBox 0 0 24 24, standard brand colors) into Flutter paths so the button
// ships the real logo without a raster asset or an SVG package.

class _GoogleGLogo extends StatelessWidget {
  const _GoogleGLogo({required this.size});

  final double size;

  @override
  Widget build(BuildContext context) {
    return RepaintBoundary(
      child: SizedBox(
        width: size,
        height: size,
        child: CustomPaint(painter: _GoogleGPainter()),
      ),
    );
  }
}

class _GoogleGPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    canvas.save();
    canvas.scale(size.width / 24);

    void draw(String hex, Path path) {
      canvas.drawPath(
        path,
        Paint()
          ..color = Color(int.parse('FF$hex', radix: 16))
          ..style = PaintingStyle.fill,
      );
    }

    draw('4285F4', _bluePath());
    draw('34A853', _greenPath());
    draw('FBBC05', _yellowPath());
    draw('EA4335', _redPath());

    canvas.restore();
  }

  @override
  bool shouldRepaint(covariant _GoogleGPainter oldDelegate) => false;

  static Path _bluePath() {
    final path = Path()
      ..moveTo(22.56, 12.25)
      ..cubicTo(22.56, 11.47, 22.49, 10.72, 22.36, 10.0)
      ..lineTo(12, 10.0)
      ..lineTo(12, 14.26)
      ..lineTo(17.92, 14.26)
      ..cubicTo(17.66, 15.63, 16.88, 16.79, 15.71, 17.57)
      ..lineTo(15.71, 20.34)
      ..lineTo(19.28, 20.34)
      ..cubicTo(21.36, 18.42, 22.56, 15.6, 22.56, 12.25)
      ..close();
    return path;
  }

  static Path _greenPath() {
    final path = Path()
      ..moveTo(12, 23)
      ..cubicTo(14.97, 23, 17.46, 22.02, 19.28, 20.34)
      ..lineTo(15.71, 17.57)
      ..cubicTo(14.73, 18.23, 13.48, 18.63, 12, 18.63)
      ..cubicTo(9.14, 18.63, 6.71, 16.7, 5.84, 14.1)
      ..lineTo(2.18, 14.1)
      ..lineTo(2.18, 16.94)
      ..cubicTo(3.99, 20.53, 7.7, 23, 12, 23)
      ..close();
    return path;
  }

  static Path _yellowPath() {
    final path = Path()
      ..moveTo(5.84, 14.09)
      ..cubicTo(5.62, 13.43, 5.49, 12.73, 5.49, 12.0)
      // Smooth cubic: first control is the reflection of the previous one.
      ..cubicTo(5.49, 11.27, 5.62, 10.57, 5.84, 9.91)
      ..lineTo(5.84, 7.07)
      ..lineTo(2.18, 7.07)
      ..cubicTo(1.43, 8.55, 1.0, 10.22, 1.0, 12.0)
      ..cubicTo(1.0, 13.78, 1.43, 15.45, 2.18, 16.93)
      ..lineTo(5.03, 14.71)
      ..lineTo(5.84, 14.09)
      ..close();
    return path;
  }

  static Path _redPath() {
    final path = Path()
      ..moveTo(12, 5.38)
      ..cubicTo(13.62, 5.38, 15.06, 5.94, 16.21, 7.02)
      ..lineTo(19.35, 3.87)
      ..cubicTo(17.45, 2.09, 14.97, 1.0, 12.0, 1.0)
      ..cubicTo(7.7, 1.0, 3.99, 3.47, 2.18, 7.07)
      ..lineTo(5.84, 9.91)
      ..cubicTo(6.71, 7.31, 9.14, 5.38, 12.0, 5.38)
      ..close();
    return path;
  }
}
