import 'dart:convert';

import 'package:material_ui/material_ui.dart';

import '../../core/api_client.dart';
import '../../core/theme.dart';
import '../../data/routine_repository.dart';
import '../../data/task_repository.dart';
import 'violations_panel.dart';
import 'week_calendar.dart';

// Screen -----------------------------------------------------------------------

enum _Phase { idle, loading, questions, draft, error }

/// Routine review (spec §4): generate a draft, read it on the week grid,
/// then Accept / Regenerate / flag a block as unrealistic. Nothing becomes
/// `active` without an explicit Accept.
class RoutineReviewScreen extends StatefulWidget {
  const RoutineReviewScreen({
    super.key,
    required this.routineRepository,
    required this.taskRepository,
    required this.settingsRepository,
    this.onSessionExpired,
  });

  final RoutineRepository routineRepository;
  final TaskRepository taskRepository;
  final SettingsRepository settingsRepository;

  /// Bounces the app back to sign-in when the worker rejects the session.
  final VoidCallback? onSessionExpired;

  @override
  State<RoutineReviewScreen> createState() => _RoutineReviewScreenState();
}

class _RoutineReviewScreenState extends State<RoutineReviewScreen> {
  /// Fallback frame for the grid when no window is stored yet — the spec's
  /// own example window (spec §6); the settings screen owns the stored value.
  static const _defaultWindow = AvailableHours(start: '07:00', end: '23:00');

  _Phase _phase = _Phase.idle;
  GenerateResult? _result;
  bool _accepted = false;
  bool _busy = false;
  String? _errorMessage;
  bool _sessionExpiredHandled = false;

  AvailableHours _window = _defaultWindow;
  Map<String, TaskType> _taskTypes = const {};
  Map<String, String> _taskTitles = const {};
  List<TextEditingController> _answerControllers = const [];
  String? _answerError;

  @override
  void initState() {
    super.initState();
    _loadContext();
  }

  @override
  void dispose() {
    for (final controller in _answerControllers) {
      controller.dispose();
    }
    super.dispose();
  }

  /// Loads what the grid frames itself with: the stored available-hours
  /// window and the task types/titles blocks are colored and labeled by.
  /// Both are presentational — a failure degrades (default window / neutral
  /// blocks), it never blocks the review; only a rejected session bounces.
  Future<void> _loadContext() async {
    try {
      final fetched = await widget.settingsRepository.fetch();
      if (!mounted) return;
      setState(() {
        _window = fetched.isSet ? fetched : _defaultWindow;
      });
    } on SessionExpiredException {
      _handleSessionExpired();
      // The session is dead — never fire the tasks fetch with it.
      return;
    } catch (_) {
      if (!mounted) return;
      setState(() => _window = _defaultWindow);
    }

    try {
      final tasks = await widget.taskRepository.fetchAll();
      if (!mounted) return;
      setState(() {
        _taskTypes = {for (final task in tasks) task.id: task.type};
        _taskTitles = {for (final task in tasks) task.id: task.title};
      });
    } on SessionExpiredException {
      _handleSessionExpired();
    } catch (_) {
      // Neutral blocks — coloring is a nicety, not the review's payload.
    }
  }

  void _handleSessionExpired() {
    if (_sessionExpiredHandled || !mounted) return;
    _sessionExpiredHandled = true;
    final callback = widget.onSessionExpired;
    if (callback != null) {
      callback();
    } else {
      setState(() {
        _phase = _Phase.error;
        _errorMessage = 'Your session has expired. Sign in again to continue.';
      });
    }
  }

  // Actions ---------------------------------------------------------------------

  Future<void> _generate({List<String> answers = const []}) async {
    setState(() {
      _phase = _Phase.loading;
      _errorMessage = null;
      _answerError = null;
    });
    try {
      final result = await widget.routineRepository.generate(answers: answers);
      if (!mounted) return;
      _adoptResult(result);
    } on SessionExpiredException {
      _handleSessionExpired();
    } on ApiException catch (error) {
      // Server-reported failure (422/429/502 `{error: code}`) — name the
      // server's reason, not the connection.
      if (!mounted) return;
      setState(() {
        _phase = _Phase.error;
        _errorMessage = _serverErrorMessage(error);
      });
    } on FormatException {
      // A response we can't parse is a broken reply, not a dead network.
      if (!mounted) return;
      setState(() {
        _phase = _Phase.error;
        _errorMessage = 'The server sent an unexpected response. Try again.';
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _phase = _Phase.error;
        _errorMessage = 'Check your connection and try again.';
      });
    }
  }

  /// Copy for a worker-rejected generate call, keyed on its `{error: code}`
  /// body; unknown codes surface the code itself (or the status) verbatim.
  static String _serverErrorMessage(ApiException error) {
    final code = _serverErrorCode(error.message);
    switch (code) {
      case 'rate_limited':
        return 'The service is busy right now — wait a moment and try again.';
      case 'generation_failed':
        return 'The generator couldn\'t build a routine from your tasks. '
            'Try again, or add more detail to them.';
      default:
        return 'The server rejected the request'
            '${code != null ? ' ($code)' : ' (HTTP ${error.statusCode})'}. '
            'Try again.';
    }
  }

  /// `{ "error": "…" }` from a response body; null when it isn't that shape.
  static String? _serverErrorCode(String body) {
    try {
      final decoded = jsonDecode(body);
      if (decoded is Map<String, dynamic> && decoded['error'] is String) {
        return decoded['error'] as String;
      }
    } on FormatException {
      // Non-JSON body — fall through.
    }
    return null;
  }

  /// Installs a fresh result: draft → grid, questions → answer round
  /// (always a fresh draft state — accepting is per version).
  void _adoptResult(GenerateResult result) {
    setState(() {
      _result = result;
      _accepted = false;
      if (result.needsQuestions) {
        _setQuestions(result.questions);
        _phase = _Phase.questions;
      } else {
        _phase = _Phase.draft;
      }
    });
  }

  void _setQuestions(List<String> questions) {
    for (final controller in _answerControllers) {
      controller.dispose();
    }
    _answerControllers = [
      for (final _ in questions) TextEditingController(),
    ];
  }

  Future<void> _submitAnswers() async {
    final answers = [
      for (final controller in _answerControllers) controller.text.trim(),
    ];
    if (answers.any((answer) => answer.isEmpty)) {
      setState(() => _answerError = 'Answer every question to continue.');
      return;
    }
    await _generate(answers: answers);
  }

  Future<void> _accept() async {
    final id = _result?.routineId;
    if (id == null || _busy) return;
    setState(() => _busy = true);
    try {
      await widget.routineRepository.accept(id);
      if (!mounted) return;
      setState(() {
        _accepted = true;
        _busy = false;
      });
    } on SessionExpiredException {
      _handleSessionExpired();
    } catch (_) {
      if (!mounted) return;
      setState(() => _busy = false);
      _showSnackBar('Couldn\'t accept the routine. Try again.');
    }
  }

  Future<void> _regenerate() async {
    final id = _result?.routineId;
    if (id == null || _busy) return;
    setState(() => _busy = true);
    try {
      final result = await widget.routineRepository.regenerate(id);
      if (!mounted) return;
      setState(() => _busy = false);
      _adoptResult(result);
    } on SessionExpiredException {
      _handleSessionExpired();
    } catch (_) {
      if (!mounted) return;
      setState(() => _busy = false);
      _showSnackBar('Couldn\'t regenerate. Try again.');
    }
  }

  Future<void> _reportUnrealistic(RoutineBlock block) async {
    final id = _result?.routineId;
    if (id == null) return;

    final reason = await showDialog<String>(
      context: context,
      builder: (dialogContext) => _UnrealisticDialog(),
    );
    if (reason == null || !mounted) return;

    try {
      await widget.routineRepository.reportUnrealistic(id, block.id, reason);
      if (!mounted) return;
      _showSnackBar(
        'Reason sent — the next routine will take it into account.',
      );
    } on SessionExpiredException {
      _handleSessionExpired();
    } catch (_) {
      if (!mounted) return;
      _showSnackBar('Couldn\'t send the reason. Try again.');
    }
  }

  void _showSnackBar(String message) {
    if (!mounted) return;
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(message)));
  }

  // Building --------------------------------------------------------------------

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(title: const Text('Routine review')),
      body: SafeArea(child: _buildBody()),
    );
  }

  Widget _buildBody() {
    switch (_phase) {
      case _Phase.idle:
        return _idleState();
      case _Phase.loading:
        return _loadingState();
      case _Phase.questions:
        return _questionsState();
      case _Phase.draft:
        return _draftState();
      case _Phase.error:
        return _errorState();
    }
  }

  /// Empty state that teaches: what this screen is for and the one action.
  Widget _idleState() {
    return Center(
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(AppSpacing.lg),
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 440),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const ExcludeSemantics(
                child: Icon(
                  Icons.calendar_month_rounded,
                  size: 40,
                  color: AppColors.mutedForeground,
                ),
              ),
              const SizedBox(height: AppSpacing.md),
              Text('Build your weekly routine', style: AppTypography.title),
              const SizedBox(height: AppSpacing.xs),
              Text(
                'Turn your tasks, deadlines and fixed events into a week '
                'you can accept, regenerate, or flag as unrealistic.',
                textAlign: TextAlign.center,
                style: AppTypography.body.copyWith(
                  color: AppColors.mutedForeground,
                ),
              ),
              const SizedBox(height: AppSpacing.lg),
              FilledButton(
                onPressed: _busy ? null : () => _generate(),
                child: const Text('Generate routine'),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _loadingState() {
    return Center(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Semantics(
            label: 'Generating routine',
            child: const CircularProgressIndicator(),
          ),
          const SizedBox(height: AppSpacing.md),
          Text(
            'Generating your routine…',
            style: AppTypography.caption.copyWith(
              color: AppColors.mutedForeground,
            ),
          ),
        ],
      ),
    );
  }

  /// One clarifying round (spec §4: at most one) — questions are the labels,
  /// answers feed straight back into generate.
  Widget _questionsState() {
    final questions = _result?.questions ?? const <String>[];
    return Center(
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(AppSpacing.lg),
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 560),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('A few things before we can plan', style: AppTypography.title),
              const SizedBox(height: AppSpacing.xs),
              Text(
                'Answer these and we\'ll turn your tasks into a weekly draft.',
                style: AppTypography.body.copyWith(
                  color: AppColors.mutedForeground,
                ),
              ),
              const SizedBox(height: AppSpacing.lg),
              for (var index = 0; index < questions.length; index++) ...[
                Text(questions[index], style: AppTypography.label),
                const SizedBox(height: AppSpacing.xs),
                TextField(
                  key: ValueKey('answer-field-$index'),
                  controller: _answerControllers[index],
                  minLines: 1,
                  maxLines: 3,
                  decoration: const InputDecoration(
                    hintText: 'Your answer',
                  ),
                ),
                const SizedBox(height: AppSpacing.md),
              ],
              if (_answerError != null) ...[
                Text(
                  _answerError!,
                  style: AppTypography.caption.copyWith(
                    color: AppColors.destructive,
                  ),
                ),
                const SizedBox(height: AppSpacing.sm),
              ],
              FilledButton(
                onPressed: _busy ? null : _submitAnswers,
                child: const Text('Submit answers'),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _draftState() {
    final result = _result!;
    final hasResidual = result.residual.isNotEmpty;
    return SingleChildScrollView(
      padding: const EdgeInsets.fromLTRB(
        AppSpacing.lg,
        AppSpacing.md,
        AppSpacing.lg,
        AppSpacing.xxl * 2,
      ),
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 960),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // Header: status + the brief's [Accept] [Regenerate] actions.
              Row(
                children: [
                  _statusChip(result),
                  const Spacer(),
                  if (!_accepted) ...[
                    FilledButton(
                      onPressed:
                          _busy || result.routineId == null ? null : _accept,
                      child: const Text('Accept'),
                    ),
                    const SizedBox(width: AppSpacing.sm),
                  ],
                  OutlinedButton(
                    onPressed:
                        _busy || result.routineId == null ? null : _regenerate,
                    child: const Text('Regenerate'),
                  ),
                ],
              ),
              const SizedBox(height: AppSpacing.lg),
              WeekCalendar(
                blocks: result.blocks,
                windowStart: _window.start,
                windowEnd: _window.end,
                taskTypes: _taskTypes,
                taskTitles: _taskTitles,
                onReportUnrealistic: _reportUnrealistic,
              ),
              const SizedBox(height: AppSpacing.md),
              _legend(),
              if (hasResidual) ...[
                const SizedBox(height: AppSpacing.lg),
                ViolationsPanel(
                  violations: result.residual,
                  iterations: result.iterations,
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }

  Widget _statusChip(GenerateResult result) {
    final active = _accepted;
    return Container(
      padding: const EdgeInsets.symmetric(
        horizontal: AppSpacing.sm,
        vertical: AppSpacing.xs,
      ),
      decoration: BoxDecoration(
        color: active ? AppColors.accentTint : AppColors.surfaceAlt,
        border: Border.all(
          color: active ? AppColors.accentStrong : AppColors.border,
        ),
        borderRadius: BorderRadius.circular(AppRadius.sm),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (active) ...[
            const Icon(
              Icons.check_circle_rounded,
              size: 14,
              color: AppColors.accentStrong,
            ),
            const SizedBox(width: AppSpacing.xs),
          ],
          Text(
            active ? 'Active' : 'Draft v${result.version}',
            style: AppTypography.caption.copyWith(
              fontWeight: FontWeight.w600,
              color: active ? AppColors.accentStrong : AppColors.mutedForeground,
            ),
          ),
        ],
      ),
    );
  }

  /// Type legend — the color↔type mapping is stated, never implied.
  Widget _legend() {
    return Row(
      children: [
        _legendSwatch(
          fill: AppColors.accentTint,
          border: AppColors.accentStrong,
        ),
        const SizedBox(width: AppSpacing.xs),
        Text('Obligation', style: AppTypography.caption),
        const SizedBox(width: AppSpacing.lg),
        _legendSwatch(fill: AppColors.surface, border: AppColors.border),
        const SizedBox(width: AppSpacing.xs),
        Text('Hobby', style: AppTypography.caption),
      ],
    );
  }

  Widget _legendSwatch({required Color fill, required Color border}) {
    return Container(
      width: 12,
      height: 12,
      decoration: BoxDecoration(
        color: fill,
        border: Border.all(color: border),
        borderRadius: BorderRadius.circular(3),
      ),
    );
  }

  Widget _errorState() {
    return Center(
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(AppSpacing.lg),
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 440),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const ExcludeSemantics(
                child: Icon(
                  Icons.error_outline_rounded,
                  size: 40,
                  color: AppColors.mutedForeground,
                ),
              ),
              const SizedBox(height: AppSpacing.md),
              Text(
                'Couldn\'t build your routine',
                style: AppTypography.title,
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: AppSpacing.xs),
              Text(
                _errorMessage ?? 'Something went wrong.',
                textAlign: TextAlign.center,
                style: AppTypography.body.copyWith(
                  color: AppColors.mutedForeground,
                ),
              ),
              const SizedBox(height: AppSpacing.lg),
              FilledButton(
                onPressed: () => _generate(),
                child: const Text('Try again'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

// Unrealistic dialog ------------------------------------------------------------

/// Reason capture for one block (brief: overflow menu → "This block was
/// unrealistic…" → reason dialog → reportUnrealistic). Validates before it
/// closes so an empty reason never leaves the dialog silently.
class _UnrealisticDialog extends StatefulWidget {
  @override
  State<_UnrealisticDialog> createState() => _UnrealisticDialogState();
}

class _UnrealisticDialogState extends State<_UnrealisticDialog> {
  final TextEditingController _controller = TextEditingController();
  String? _error;

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  void _send() {
    final reason = _controller.text.trim();
    if (reason.isEmpty) {
      setState(
        () => _error = 'Enter a reason so the next routine can learn from it.',
      );
      return;
    }
    Navigator.of(context).pop(reason);
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: const Text('This block was unrealistic…'),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Tell us what made it unworkable. The next routine will take '
            'it into account.',
            style: AppTypography.caption.copyWith(
              color: AppColors.mutedForeground,
            ),
          ),
          const SizedBox(height: AppSpacing.md),
          TextField(
            key: const Key('unrealistic-reason-field'),
            controller: _controller,
            autofocus: true,
            minLines: 2,
            maxLines: 4,
            maxLength: 1000,
            decoration: InputDecoration(
              hintText: 'e.g. 6am practice doesn\'t fit my mornings',
              counterText: '',
              errorText: _error,
            ),
          ),
        ],
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(),
          child: const Text('Cancel'),
        ),
        FilledButton(onPressed: _send, child: const Text('Send reason')),
      ],
    );
  }
}
