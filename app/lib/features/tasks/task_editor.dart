import 'package:material_ui/material_ui.dart';

import '../../core/api_client.dart';
import '../../core/theme.dart';
import '../../data/document_uploader.dart';
import '../../data/task_repository.dart';
import 'attach_document_sheet.dart';

/// Task create/edit dialog — the FAB and each list tile open it.
///
/// Fields per the Task 5 brief: title, type toggle, hours/week, minutes/day,
/// deadline picker, acceptance criteria. Pops with the saved [Task] on success
/// so the list can merge it without a refetch; `null` on cancel.
/// [task] non-null = edit mode (prefilled, `update`); null = create (`create`).
class TaskEditor extends StatefulWidget {
  const TaskEditor({
    super.key,
    required this.repository,
    this.task,
    this.onSessionExpired,
  });

  final TaskRepository repository;

  /// The task being edited; `null` means "create a new task".
  final Task? task;

  /// Bounces the app back to sign-in when the worker rejects the session.
  final VoidCallback? onSessionExpired;

  @override
  State<TaskEditor> createState() => _TaskEditorState();
}

enum _SaveStatus { idle, saving }

class _TaskEditorState extends State<TaskEditor> {
  final _formKey = GlobalKey<FormState>();
  late final TextEditingController _title;
  late final TextEditingController _hours;
  late final TextEditingController _minutes;
  late final TextEditingController _acceptance;
  late TaskType _type;
  String? _deadline; // ISO 8601 (date-only on create; as stored when editing)
  _SaveStatus _status = _SaveStatus.idle;
  String? _formError; // server-side 422 banner / network failure message

  bool get _editing => widget.task != null;

  @override
  void initState() {
    super.initState();
    final task = widget.task;
    _title = TextEditingController(text: task?.title ?? '');
    _hours = TextEditingController(
      text: task == null || task.estHoursPerWeek == 0
          ? ''
          : _trimNumber(task.estHoursPerWeek),
    );
    _minutes = TextEditingController(
      text: task == null || task.estMinutesPerDay == 0
          ? ''
          : '${task.estMinutesPerDay}',
    );
    _acceptance = TextEditingController(text: task?.acceptanceCriteria ?? '');
    _type = task?.type ?? TaskType.obligation;
    _deadline = task?.deadline;
  }

  @override
  void dispose() {
    _title.dispose();
    _hours.dispose();
    _minutes.dispose();
    _acceptance.dispose();
    super.dispose();
  }

  static String _trimNumber(double value) {
    return value == value.roundToDouble()
        ? value.round().toString()
        : value.toString();
  }

  // Save ------------------------------------------------------------------------

  Future<void> _submit() async {
    setState(() => _formError = null);
    if (!(_formKey.currentState?.validate() ?? false)) return;
    setState(() => _status = _SaveStatus.saving);

    try {
      final Task saved;
      if (_editing) {
        saved = await widget.repository.update(widget.task!.id, _patch());
      } else {
        saved = await widget.repository.create(_draft());
      }
      if (!mounted) return;
      Navigator.of(context).pop(saved);
    } on ValidationException catch (error) {
      if (!mounted) return;
      setState(() {
        _status = _SaveStatus.idle;
        _formError = error.message;
      });
    } on SessionExpiredException {
      if (!mounted) return;
      // Close the dialog first — the parent swaps the screen to sign-in and
      // the dialog route must not outlive it.
      Navigator.of(context).pop();
      widget.onSessionExpired?.call();
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _status = _SaveStatus.idle;
        _formError = "Couldn't save your task. Check your connection and try again.";
      });
    }
  }

  TaskDraft _draft() {
    return TaskDraft(
      title: _title.text.trim(),
      type: _type,
      estHoursPerWeek: double.tryParse(_hours.text.trim()) ?? 0,
      estMinutesPerDay: int.tryParse(_minutes.text.trim()) ?? 0,
      deadline: _deadline,
      acceptanceCriteria: _trimmedOrNull(_acceptance.text),
    );
  }

  TaskPatch _patch() {
    return TaskPatch(
      title: _title.text.trim(),
      type: _type,
      estHoursPerWeek: double.tryParse(_hours.text.trim()) ?? 0,
      estMinutesPerDay: int.tryParse(_minutes.text.trim()) ?? 0,
      deadline: _deadline,
      acceptanceCriteria: _trimmedOrNull(_acceptance.text),
    );
  }

  String? _trimmedOrNull(String text) {
    final trimmed = text.trim();
    return trimmed.isEmpty ? null : trimmed;
  }

  // Deadline --------------------------------------------------------------------

  Future<void> _pickDeadline() async {
    final first = DateTime(2020);
    final last = DateTime(2100);
    final now = DateTime.now();
    final parsed = _deadline != null ? DateTime.tryParse(_deadline!) : null;
    // showDatePicker asserts initialDate ∈ [firstDate, lastDate]; clamp a
    // stored value that predates the window instead of crashing.
    var initial = parsed ?? now;
    if (initial.isBefore(first)) initial = first;
    if (initial.isAfter(last)) initial = last;

    final picked = await showDatePicker(
      context: context,
      initialDate: initial,
      firstDate: first,
      lastDate: last,
    );
    if (picked == null || !mounted) return;
    setState(() {
      _deadline = DateTime(picked.year, picked.month, picked.day).toIso8601String();
    });
  }

  void _clearDeadline() {
    setState(() => _deadline = null);
  }

  // Attach ----------------------------------------------------------------------

  /// Paperclip (edit mode only — a new task has no id yet): opens the
  /// documents sheet over the editor. On session expiry the sheet has already
  /// popped itself; close the editor before handing navigation back, the same
  /// order as [_submit] (the parent swaps screens and the dialog must not
  /// outlive it).
  Future<void> _openAttachSheet() async {
    final task = widget.task;
    if (task == null) return;
    await showAttachDocumentSheet(
      context: context,
      taskId: task.id,
      uploader: DocumentUploader(api: widget.repository.api),
      onSessionExpired: () {
        if (!mounted) return;
        Navigator.of(context).pop();
        widget.onSessionExpired?.call();
      },
    );
  }

  // Build -----------------------------------------------------------------------

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: Row(
        children: [
          Expanded(
            child: Text(_editing ? 'Edit task' : 'New task'),
          ),
          if (_editing)
            IconButton(
              key: const Key('attach-documents-button'),
              onPressed: _openAttachSheet,
              tooltip: 'Attach documents',
              icon: const Icon(Icons.attach_file_rounded, size: 20),
            ),
        ],
      ),
      content: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 440),
        child: SingleChildScrollView(
          child: Form(
            key: _formKey,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                if (_formError != null) ...[
                  _FormErrorBanner(message: _formError!),
                  const SizedBox(height: AppSpacing.md),
                ],
                _buildTitleField(),
                const SizedBox(height: AppSpacing.md),
                _buildTypeToggle(),
                const SizedBox(height: AppSpacing.md),
                _buildEffortFields(),
                const SizedBox(height: AppSpacing.md),
                _buildDeadlineField(),
                const SizedBox(height: AppSpacing.md),
                _buildAcceptanceField(),
              ],
            ),
          ),
        ),
      ),
      actions: [
        OutlinedButton(
          onPressed: _status == _SaveStatus.saving ? null : () => Navigator.pop(context),
          child: const Text('Cancel'),
        ),
        FilledButton(
          onPressed: _status == _SaveStatus.saving ? null : _submit,
          child: _status == _SaveStatus.saving
              ? const SizedBox(
                  width: 20,
                  height: 20,
                  child: CircularProgressIndicator(
                    strokeWidth: 2,
                    color: AppColors.onAccent,
                  ),
                )
              : Text(_editing ? 'Save changes' : 'Create task'),
        ),
      ],
    );
  }

  Widget _buildTitleField() {
    return TextFormField(
      key: const Key('task-title-field'),
      controller: _title,
      textInputAction: TextInputAction.next,
      decoration: const InputDecoration(
        labelText: 'Title',
        hintText: 'What needs doing?',
      ),
      validator: (value) =>
          value == null || value.trim().isEmpty ? 'Enter a title.' : null,
    );
  }

  /// Type toggle: obligation vs hobby (spec §3 — hobbies get the lighter
  /// verification by default; the toggle itself only picks the task type).
  Widget _buildTypeToggle() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text('Type', style: AppTypography.label),
        const SizedBox(height: AppSpacing.sm),
        SegmentedButton<TaskType>(
          segments: const [
            ButtonSegment(value: TaskType.obligation, label: Text('Obligation')),
            ButtonSegment(value: TaskType.hobby, label: Text('Hobby')),
          ],
          selected: {_type},
          showSelectedIcon: false,
          onSelectionChanged: (selection) =>
              setState(() => _type = selection.first),
          style: ButtonStyle(
            minimumSize: WidgetStateProperty.all(const Size(0, 48)),
            backgroundColor: WidgetStateProperty.resolveWith((states) =>
                states.contains(WidgetState.selected)
                    ? AppColors.accentTint
                    : AppColors.surface),
            foregroundColor: WidgetStateProperty.resolveWith((states) =>
                states.contains(WidgetState.selected)
                    ? AppColors.accentStrong
                    : AppColors.mutedForeground),
            side: WidgetStateProperty.all(
              const BorderSide(color: AppColors.border),
            ),
            shape: WidgetStateProperty.all(
              RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(AppRadius.md),
              ),
            ),
            textStyle: WidgetStateProperty.all(AppTypography.label),
          ),
        ),
      ],
    );
  }

  /// Hours/week and minutes/day side by side (4/8 rhythm, even split).
  Widget _buildEffortFields() {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Expanded(child: _buildHoursField()),
        const SizedBox(width: AppSpacing.md),
        Expanded(child: _buildMinutesField()),
      ],
    );
  }

  Widget _buildHoursField() {
    return TextFormField(
      key: const Key('task-hours-field'),
      controller: _hours,
      keyboardType: const TextInputType.numberWithOptions(decimal: true),
      decoration: const InputDecoration(labelText: 'Hours per week'),
      validator: (value) {
        final text = value?.trim() ?? '';
        if (text.isEmpty || double.tryParse(text) != null) return null;
        return 'Enter a number.';
      },
    );
  }

  Widget _buildMinutesField() {
    return TextFormField(
      key: const Key('task-minutes-field'),
      controller: _minutes,
      keyboardType: TextInputType.number,
      decoration: const InputDecoration(labelText: 'Minutes per day'),
      validator: (value) {
        final text = value?.trim() ?? '';
        if (text.isEmpty || int.tryParse(text) != null) return null;
        return 'Enter a whole number.';
      },
    );
  }

  Widget _buildDeadlineField() {
    final deadlineDate = _deadline != null ? DateTime.tryParse(_deadline!) : null;
    final hasDeadline = deadlineDate != null;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text('Deadline', style: AppTypography.label),
        const SizedBox(height: AppSpacing.sm),
        Row(
          children: [
            Expanded(
              child: OutlinedButton.icon(
                onPressed: _pickDeadline,
                icon: const Icon(Icons.calendar_today_rounded, size: 18),
                label: Text(
                  deadlineDate != null
                      ? 'Due ${MaterialLocalizations.of(context).formatCompactDate(deadlineDate)}'
                      : 'No deadline',
                ),
              ),
            ),
            if (hasDeadline) ...[
              const SizedBox(width: AppSpacing.sm),
              IconButton(
                onPressed: _clearDeadline,
                tooltip: 'Clear deadline',
                icon: const Icon(Icons.close_rounded),
              ),
            ],
          ],
        ),
      ],
    );
  }

  Widget _buildAcceptanceField() {
    return TextFormField(
      key: const Key('task-acceptance-field'),
      controller: _acceptance,
      maxLines: 3,
      textInputAction: TextInputAction.done,
      onFieldSubmitted: (_) => _submit(),
      decoration: const InputDecoration(
        labelText: 'Acceptance criteria',
        helperText: "How you'll know it's done.",
      ),
    );
  }
}

// Error banner -------------------------------------------------------------------

/// Inline server/network error above the form: names the problem, announced
/// to assistive tech; fields keep their own inline validation errors.
class _FormErrorBanner extends StatelessWidget {
  const _FormErrorBanner({required this.message});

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
            Expanded(child: Text(message, style: AppTypography.body)),
          ],
        ),
      ),
    );
  }
}
