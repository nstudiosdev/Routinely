import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import '../../core/theme.dart';
import '../../data/routine_repository.dart';
import '../../data/task_repository.dart';

// Day contract -----------------------------------------------------------------

/// Day numbering — the DART MIRROR of the worker's ONE source of truth
/// (`DAY_OF_WEEK_LABELS` in `worker/src/validate/rules.ts`): index 0 =
/// Sunday … 6 = Saturday, matching `day_of_week` in migrations/0001_init.sql
/// and JS `Date#getUTCDay`.
///
/// Never renumber or reorder this array: deadline/violation comparisons are
/// made against these values across languages (Task 9's cross-language
/// contract), and the grid below maps them to columns without changing them.
const kDayOfWeekLabels = <String>[
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

/// Column display order for the brief's "week grid (Mon–Sun)": Monday first,
/// Sunday last — a DISPLAY choice only. Day numbers stay 0 = Sunday.
const kWeekDisplayOrder = <int>[1, 2, 3, 4, 5, 6, 0];

// Calendar ---------------------------------------------------------------------

/// 'HH:MM' → minutes since midnight; null when unparseable.
int? _tryMinutes(String hhmm) {
  final match = RegExp(r'^(\d{1,2}):(\d{2})$').firstMatch(hhmm.trim());
  if (match == null) return null;
  final hours = int.parse(match.group(1)!);
  final minutes = int.parse(match.group(2)!);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

int _minutesOf(String hhmm) => _tryMinutes(hhmm) ?? 0;

String _labelOf(int minutes) {
  final hours = (minutes ~/ 60).toString().padLeft(2, '0');
  final mins = (minutes % 60).toString().padLeft(2, '0');
  return '$hours:$mins';
}

/// One scheduled block positioned in time, colored by task type.
class _BlockTile extends StatelessWidget {
  const _BlockTile({
    required this.block,
    required this.title,
    required this.taskType,
    required this.top,
    required this.height,
    required this.onReportUnrealistic,
  });

  final RoutineBlock block;
  final String title;
  final TaskType? taskType;
  final double top;
  final double height;
  final ValueChanged<RoutineBlock> onReportUnrealistic;

  ({Color background, Color border}) get _style => switch (taskType) {
        // Obligations carry the accent (the priority class); hobbies stay
        // neutral. The legend labels both, so color is never the only
        // indicator of type.
        TaskType.obligation =>
          (background: AppColors.accentTint, border: AppColors.accentStrong),
        _ => (background: AppColors.surface, border: AppColors.border),
      };

  String get _typeName => switch (taskType) {
        TaskType.obligation => 'Obligation',
        TaskType.hobby => 'Hobby',
        null => 'Block',
      };

  @override
  Widget build(BuildContext context) {
    final style = _style;
    return Positioned(
      key: ValueKey('block-${block.id}'),
      top: top,
      // Floor below the shortest sane block (30 min = 24 px at 0.8 px/min):
      // two text lines + padding must fit without a RenderFlex overflow.
      height: math.max(height, 44),
      left: 3,
      right: 3,
      child: Semantics(
        label: '$_typeName: $title, ${block.start} to ${block.end}',
        child: Container(
          padding: const EdgeInsets.symmetric(
            horizontal: AppSpacing.xs,
            vertical: 3,
          ),
          decoration: BoxDecoration(
            color: style.background,
            border: Border.all(color: style.border),
            borderRadius: BorderRadius.circular(AppRadius.sm),
          ),
          child: Stack(
            children: [
              // Title + time; clear of the options button on the right.
              Padding(
                padding: const EdgeInsets.only(right: 30),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: AppTypography.caption.copyWith(
                        fontWeight: FontWeight.w600,
                        color: AppColors.foreground,
                      ),
                    ),
                    Text(
                      '${block.start}–${block.end}',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: AppTypography.caption.copyWith(
                        color: AppColors.mutedForeground,
                      ),
                    ),
                  ],
                ),
              ),
              Positioned(
                top: 0,
                right: 0,
                child: IconButton(
                  onPressed: () => onReportUnrealistic(block),
                  tooltip: 'Block options',
                  iconSize: 18,
                  visualDensity: VisualDensity.compact,
                  constraints: const BoxConstraints(
                    minWidth: 32,
                    minHeight: 32,
                  ),
                  padding: EdgeInsets.zero,
                  icon: const Icon(
                    Icons.more_vert_rounded,
                    color: AppColors.mutedForeground,
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// One day column: hour gridlines plus the day's blocks, keyed by day number.
class _DayColumn extends StatelessWidget {
  const _DayColumn({
    super.key,
    required this.day,
    required this.blocks,
    required this.taskTypes,
    required this.taskTitles,
    required this.windowStartMinutes,
    required this.gridHeight,
    required this.onReportUnrealistic,
  });

  /// 0 = Sunday … 6 = Saturday (kDayOfWeekLabels index).
  final int day;
  final List<RoutineBlock> blocks;
  final Map<String, TaskType> taskTypes;

  /// taskId → task title (block labels).
  final Map<String, String> taskTitles;
  final int windowStartMinutes;
  final double gridHeight;
  final ValueChanged<RoutineBlock> onReportUnrealistic;

  @override
  Widget build(BuildContext context) {
    const pxPerMinute = 0.8; // 48 px per hour
    return Container(
      decoration: const BoxDecoration(
        border: Border(right: BorderSide(color: AppColors.border)),
      ),
      child: Stack(
        clipBehavior: Clip.hardEdge,
        children: [
          // Hour lines, including the window's top and bottom edges.
          for (var offset = 0.0;
              offset <= gridHeight + 0.5;
              offset += 60 * pxPerMinute)
            Positioned(
              top: offset,
              left: 0,
              right: 0,
              child: Container(height: 1, color: AppColors.border),
            ),
          for (final block in blocks)
            if (block.day == day)
              _BlockTile(
                block: block,
                title: block.taskId != null
                    ? _titleOf(block.taskId!)
                    : 'Unassigned block',
                taskType: block.taskId != null
                    ? taskTypes[block.taskId]
                    : null,
                top: math.max(
                  0,
                  (_minutesOf(block.start) - windowStartMinutes) *
                      pxPerMinute,
                ),
                height: math.max(
                  0,
                  (_minutesOf(block.end) - _minutesOf(block.start)) *
                      pxPerMinute,
                ),
                onReportUnrealistic: onReportUnrealistic,
              ),
        ],
      ),
    );
  }

  String _titleOf(String taskId) => taskTitles[taskId] ?? 'Task';
}

/// Week grid (brief: "Mon–Sun × available-hours window"): day columns in
/// [kWeekDisplayOrder] over the stored window, blocks colored by task type.
class WeekCalendar extends StatelessWidget {
  const WeekCalendar({
    super.key,
    required this.blocks,
    required this.windowStart,
    required this.windowEnd,
    required this.taskTypes,
    required this.taskTitles,
    required this.onReportUnrealistic,
  });

  /// Draft blocks to place (day 0 = Sunday … 6 = Saturday).
  final List<RoutineBlock> blocks;

  /// Available-hours window edges, 'HH:MM'.
  final String windowStart;
  final String windowEnd;

  /// taskId → type (for block coloring) and taskId → title (for labels).
  final Map<String, TaskType> taskTypes;
  final Map<String, String> taskTitles;

  final ValueChanged<RoutineBlock> onReportUnrealistic;

  @override
  Widget build(BuildContext context) {
    // Unset or unorderable window → the spec's example window (07:00–23:00)
    // so the grid always has a legible frame; the settings screen owns the
    // stored value.
    final start = _tryMinutes(windowStart);
    final end = _tryMinutes(windowEnd);
    final windowStartMinutes = start ?? 420;
    final windowEndMinutes =
        (end != null && end > windowStartMinutes) ? end : 1380;
    const pxPerMinute = 0.8;
    final gridHeight = (windowEndMinutes - windowStartMinutes) * pxPerMinute;

    return LayoutBuilder(
      builder: (context, constraints) {
        const gutterWidth = 56.0;
        final available = constraints.maxWidth - gutterWidth;
        // 140 px minimum keeps a block's time line from wrapping; narrower
        // viewports scroll the week horizontally (standard week-view
        // behavior) instead of crushing the columns.
        final columnWidth = math.max(available / 7, 140.0);
        final totalWidth = gutterWidth + columnWidth * 7;

        return SingleChildScrollView(
          child: SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: SizedBox(
              width: totalWidth,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  // Day headers (full names from the shared contract).
                  SizedBox(
                    height: 32,
                    child: Row(
                      children: [
                        const SizedBox(width: gutterWidth),
                        for (final day in kWeekDisplayOrder)
                          SizedBox(
                            width: columnWidth,
                            child: Center(
                              child: FittedBox(
                                fit: BoxFit.scaleDown,
                                child: Text(
                                  kDayOfWeekLabels[day],
                                  style: AppTypography.caption.copyWith(
                                    fontWeight: FontWeight.w600,
                                    color: AppColors.mutedForeground,
                                  ),
                                ),
                              ),
                            ),
                          ),
                      ],
                    ),
                  ),
                  SizedBox(
                    height: gridHeight + 1,
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        // Time gutter.
                        SizedBox(
                          width: gutterWidth,
                          height: gridHeight,
                          child: Stack(
                            children: [
                              for (var m = windowStartMinutes;
                                  m <= windowEndMinutes;
                                  m += 60)
                                Positioned(
                                  top: math.max(
                                    0,
                                    math.min(
                                      (m - windowStartMinutes) * pxPerMinute -
                                          7,
                                      gridHeight - 14,
                                    ),
                                  ),
                                  left: 0,
                                  right: 8,
                                  child: Text(
                                    _labelOf(m),
                                    textAlign: TextAlign.right,
                                    style: AppTypography.caption.copyWith(
                                      color: AppColors.mutedForeground,
                                    ),
                                  ),
                                ),
                            ],
                          ),
                        ),
                        for (final day in kWeekDisplayOrder)
                          SizedBox(
                            width: columnWidth,
                            height: gridHeight,
                            child: _DayColumn(
                              key: ValueKey('day-column-$day'),
                              day: day,
                              blocks: blocks,
                              taskTypes: taskTypes,
                              taskTitles: taskTitles,
                              windowStartMinutes: windowStartMinutes,
                              gridHeight: gridHeight,
                              onReportUnrealistic: onReportUnrealistic,
                            ),
                          ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        );
      },
    );
  }
}
