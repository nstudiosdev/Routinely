import 'package:material_ui/material_ui.dart';

import '../../core/theme.dart';
import '../../data/routine_repository.dart';

/// Spec §6 graceful degradation: what the bounded fixer could NOT repair,
/// surfaced with how hard it tried — "never silently accepted, never looped
/// forever".
///
/// Rendered only when [violations] is non-empty; the fixer's own output is
/// moves/drops (not stored), so each row leads with the violation's rule and
/// its message — the actionable description the deterministic validator
/// produced — as the best available suggestion for manual resolution.
class ViolationsPanel extends StatelessWidget {
  const ViolationsPanel({
    super.key,
    required this.violations,
    required this.iterations,
  });

  /// The residual violations (rule / blockId / message — worker `Violation`).
  final List<Violation> violations;

  /// How many fixer iterations ran (0–3, spec §6 hard cap).
  final int iterations;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(AppSpacing.md),
      decoration: const BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.all(Radius.circular(AppRadius.md)),
        boxShadow: [AppElevation.cardShadow],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const ExcludeSemantics(
                child: Icon(
                  Icons.warning_amber_rounded,
                  size: 20,
                  color: AppColors.destructive,
                ),
              ),
              const SizedBox(width: AppSpacing.sm),
              Expanded(
                child: Text(
                  'Conflicts the fixer couldn\'t resolve',
                  style: AppTypography.label,
                ),
              ),
            ],
          ),
          const SizedBox(height: AppSpacing.xs),
          Text(
            'Fixer ran $iterations ${iterations == 1 ? 'time' : 'times'}'
            ' · ${violations.length} remain',
            style: AppTypography.caption,
          ),
          const SizedBox(height: AppSpacing.sm),
          for (final violation in violations) ...[
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: AppSpacing.xs,
                    vertical: 2,
                  ),
                  decoration: BoxDecoration(
                    color: AppColors.surfaceAlt,
                    border: Border.all(color: AppColors.border),
                    borderRadius: BorderRadius.circular(AppRadius.sm),
                  ),
                  child: Text(
                    violation.rule,
                    style: AppTypography.caption.copyWith(
                      fontWeight: FontWeight.w600,
                      color: AppColors.mutedForeground,
                    ),
                  ),
                ),
                const SizedBox(width: AppSpacing.sm),
                Expanded(
                  child: Text(
                    violation.message,
                    style: AppTypography.caption.copyWith(
                      color: AppColors.foreground,
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: AppSpacing.sm),
          ],
        ],
      ),
    );
  }
}
