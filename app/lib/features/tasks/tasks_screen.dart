import 'package:material_ui/material_ui.dart';

import '../../core/api_client.dart';
import '../../core/theme.dart';
import '../../data/task_repository.dart';
import 'task_editor.dart';

/// Task list — the app's home after sign-in (Operate mode: scan first).
///
/// Tasks are grouped by type (Obligations, Hobbies), with loading, empty and
/// error states; the FAB and the empty-state action both open [TaskEditor].
class TasksScreen extends StatefulWidget {
  const TasksScreen({
    super.key,
    required this.repository,
    this.onSessionExpired,
    this.onOpenRoutine,
    this.onOpenSettings,
  });

  final TaskRepository repository;

  /// Bounces the app back to sign-in when the worker rejects the session.
  final VoidCallback? onSessionExpired;

  /// Opens the routine review surface (Task 11 owns the shell's navigation).
  final VoidCallback? onOpenRoutine;

  /// Opens the settings surface (available-hours window).
  final VoidCallback? onOpenSettings;

  @override
  State<TasksScreen> createState() => _TasksScreenState();
}

enum _LoadStatus { loading, ready, error }

class _TasksScreenState extends State<TasksScreen> {
  _LoadStatus _status = _LoadStatus.loading;
  List<Task> _tasks = const [];
  String? _errorMessage;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _status = _LoadStatus.loading;
      _errorMessage = null;
    });
    try {
      final tasks = await widget.repository.fetchAll();
      if (!mounted) return;
      setState(() {
        _tasks = tasks;
        _status = _LoadStatus.ready;
      });
    } on SessionExpiredException {
      _handleSessionExpired();
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _status = _LoadStatus.error;
        _errorMessage = "Couldn't load your tasks. Check your connection and try again.";
      });
    }
  }

  void _handleSessionExpired() {
    if (!mounted) return;
    final callback = widget.onSessionExpired;
    if (callback != null) {
      callback();
    } else {
      setState(() {
        _status = _LoadStatus.error;
        _errorMessage = 'Your session has expired. Sign in again to continue.';
      });
    }
  }

  /// Opens the editor dialog for [task] (null = create) and merges the saved
  /// task back into the list without a refetch.
  Future<void> _openEditor({Task? task}) async {
    final saved = await showDialog<Task>(
      context: context,
      builder: (dialogContext) => TaskEditor(
        repository: widget.repository,
        task: task,
        onSessionExpired: widget.onSessionExpired,
      ),
    );
    if (saved == null || !mounted) return;
    setState(() {
      final index = _tasks.indexWhere((existing) => existing.id == saved.id);
      if (index >= 0) {
        _tasks = [..._tasks]..[index] = saved;
      } else {
        _tasks = [..._tasks, saved];
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        title: const Text('Tasks'),
        // Entry points appear only when the shell wires them (null = hidden,
        // so screens constructed without navigation stay unchanged).
        actions: [
          if (widget.onOpenRoutine != null)
            IconButton(
              onPressed: widget.onOpenRoutine,
              tooltip: 'Routine',
              icon: const Icon(Icons.calendar_month_rounded),
            ),
          if (widget.onOpenSettings != null)
            IconButton(
              onPressed: widget.onOpenSettings,
              tooltip: 'Settings',
              icon: const Icon(Icons.settings_rounded),
            ),
        ],
      ),
      body: SafeArea(child: _buildBody()),
      floatingActionButton: FloatingActionButton(
        onPressed: () => _openEditor(),
        tooltip: 'Add task',
        child: const Icon(Icons.add_rounded),
      ),
    );
  }

  Widget _buildBody() {
    switch (_status) {
      case _LoadStatus.loading:
        return Center(
          child: Semantics(
            label: 'Loading tasks',
            child: const CircularProgressIndicator(),
          ),
        );
      case _LoadStatus.error:
        return _StatusMessage(
          icon: Icons.error_outline_rounded,
          message: _errorMessage ?? 'Something went wrong.',
          actionLabel: 'Try again',
          onAction: _load,
        );
      case _LoadStatus.ready:
        if (_tasks.isEmpty) return _emptyAction;
        return _buildList();
    }
  }

  Widget _buildList() {
    final obligations = _tasks.where((task) => task.type == TaskType.obligation).toList();
    final hobbies = _tasks.where((task) => task.type == TaskType.hobby).toList();

    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 720),
        child: ListView(
          // Bottom inset keeps the last tile clear of the FAB.
          padding: const EdgeInsets.fromLTRB(
            AppSpacing.lg,
            AppSpacing.sm,
            AppSpacing.lg,
            AppSpacing.xxl * 2,
          ),
          children: [
            if (obligations.isNotEmpty)
              _buildSection(label: 'Obligations', tasks: obligations),
            if (hobbies.isNotEmpty) _buildSection(label: 'Hobbies', tasks: hobbies),
          ],
        ),
      ),
    );
  }

  Widget _buildSection({required String label, required List<Task> tasks}) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Padding(
          padding: const EdgeInsets.symmetric(vertical: AppSpacing.sm),
          child: Text(
            label,
            style: AppTypography.label.copyWith(color: AppColors.mutedForeground),
          ),
        ),
        for (final task in tasks)
          _TaskTile(
            task: task,
            onTap: () => _openEditor(task: task),
          ),
        const SizedBox(height: AppSpacing.md),
      ],
    );
  }

  /// Empty state: one centered block whose action opens the editor.
  Widget get _emptyAction => _StatusMessage(
        icon: Icons.checklist_rounded,
        title: 'No tasks yet',
        message: 'Add your first task to start building a routine.',
        actionLabel: 'Add task',
        onAction: () => _openEditor(),
      );
}

/// Shared centered message block: icon + copy + one action (empty/error).
class _StatusMessage extends StatelessWidget {
  const _StatusMessage({
    required this.icon,
    required this.message,
    required this.actionLabel,
    required this.onAction,
    this.title,
  });

  final IconData icon;
  final String? title;
  final String message;
  final String actionLabel;
  final VoidCallback onAction;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(AppSpacing.lg),
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 440),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              ExcludeSemantics(
                child: Icon(icon, size: 40, color: AppColors.mutedForeground),
              ),
              const SizedBox(height: AppSpacing.md),
              if (title != null) ...[
                Text(title!, style: AppTypography.title),
                const SizedBox(height: AppSpacing.xs),
              ],
              Text(
                message,
                textAlign: TextAlign.center,
                style: AppTypography.body.copyWith(color: AppColors.mutedForeground),
              ),
              const SizedBox(height: AppSpacing.lg),
              FilledButton(onPressed: onAction, child: Text(actionLabel)),
            ],
          ),
        ),
      ),
    );
  }
}

// Task tile ---------------------------------------------------------------------

class _TaskTile extends StatelessWidget {
  const _TaskTile({required this.task, required this.onTap});

  final Task task;
  final VoidCallback onTap;

  String get _metaLine {
    final parts = <String>[
      if (task.estHoursPerWeek > 0)
        '${_trimNumber(task.estHoursPerWeek)} h/week',
      if (task.estMinutesPerDay > 0) '${task.estMinutesPerDay} min/day',
      if (task.deadline != null) 'Due ${_formatDeadline(task.deadline!)}',
    ];
    return parts.join('  ·  ');
  }

  static String _trimNumber(double value) {
    return value == value.roundToDouble()
        ? value.round().toString()
        : value.toString();
  }

  static String _formatDeadline(String iso) {
    final date = DateTime.tryParse(iso);
    if (date == null) return iso;
    return _formatDate(date);
  }

  static String _formatDate(DateTime date) {
    const months = [
      'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
    ];
    return '${months[date.month - 1]} ${date.day}, ${date.year}';
  }

  @override
  Widget build(BuildContext context) {
    final meta = _metaLine;
    return Container(
      margin: const EdgeInsets.only(bottom: AppSpacing.sm),
      decoration: const BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.all(Radius.circular(AppRadius.md)),
        boxShadow: [AppElevation.cardShadow],
      ),
      child: Material(
        type: MaterialType.transparency,
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(AppRadius.md),
          child: Padding(
            padding: const EdgeInsets.all(AppSpacing.md),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(task.title, style: AppTypography.label),
                if (meta.isNotEmpty) ...[
                  const SizedBox(height: AppSpacing.xs),
                  Text(meta, style: AppTypography.caption),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}
