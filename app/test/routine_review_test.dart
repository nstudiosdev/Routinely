import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:app/core/api_client.dart';
import 'package:app/core/theme.dart';
import 'package:app/data/routine_repository.dart';
import 'package:app/data/task_repository.dart';
import 'package:app/features/routine/routine_review_screen.dart';
import 'package:app/features/tasks/tasks_screen.dart';

// Fakes ------------------------------------------------------------------------

/// In-memory RoutineRepository: scripts the results each call returns and
/// records what the screen submitted.
class _FakeRoutineRepository implements RoutineRepository {
  _FakeRoutineRepository({List<GenerateResult> results = const []})
      : _results = [...results];

  final List<GenerateResult> _results;
  int _next = 0;

  /// When set, `generate` throws it instead of returning a result.
  Object? generateError;

  final List<List<String>> generateAnswers = [];
  final List<String> regeneratedIds = [];
  final List<String> acceptedIds = [];
  final List<List<Object>> unrealisticReports = [];

  GenerateResult _take() {
    final result = _results[
        _next < _results.length ? _next : _results.length - 1];
    _next += 1;
    return result;
  }

  @override
  ApiClient get api => throw UnsupportedError('not used by widget tests');

  @override
  Future<GenerateResult> generate({List<String> answers = const []}) async {
    generateAnswers.add(answers);
    final error = generateError;
    if (error != null) throw error;
    return _take();
  }

  @override
  Future<GenerateResult> regenerate(
    String id, {
    List<String> answers = const [],
  }) async {
    regeneratedIds.add(id);
    generateAnswers.add(answers);
    return _take();
  }

  @override
  Future<void> accept(String id) async {
    acceptedIds.add(id);
  }

  @override
  Future<void> reportUnrealistic(
    String id,
    String blockId,
    String reason,
  ) async {
    unrealisticReports.add([id, blockId, reason]);
  }
}

class _FakeSettingsRepository implements SettingsRepository {
  @override
  ApiClient get api => throw UnsupportedError('not used by widget tests');

  @override
  Future<AvailableHours> fetch() async =>
      const AvailableHours(start: '07:00', end: '23:00');

  @override
  Future<void> save({required String start, required String end}) async {}
}

/// Settings fetch that answers with a dead session (401 → SessionExpired).
class _ExpiredSettingsRepository implements SettingsRepository {
  @override
  ApiClient get api => throw UnsupportedError('not used by widget tests');

  @override
  Future<AvailableHours> fetch() async =>
      throw const SessionExpiredException();

  @override
  Future<void> save({required String start, required String end}) async {}
}

class _FakeTaskRepository implements TaskRepository {
  _FakeTaskRepository({this.seed = const []});

  final List<Task> seed;
  int fetchAllCalls = 0;

  @override
  ApiClient get api => throw UnsupportedError('not used by widget tests');

  @override
  Future<List<Task>> fetchAll() async {
    fetchAllCalls += 1;
    return seed;
  }

  @override
  Future<Task> create(TaskDraft draft) async =>
      throw UnsupportedError('not used by widget tests');

  @override
  Future<Task> update(String id, TaskPatch patch) async =>
      throw UnsupportedError('not used by widget tests');

  @override
  Future<void> remove(String id) async =>
      throw UnsupportedError('not used by widget tests');
}

Task _task({required String id, required String title, required TaskType type}) {
  return Task(
    id: id,
    title: title,
    description: '',
    type: type,
    source: TaskSource.manual,
    weight: null,
    estHoursPerWeek: 2,
    estMinutesPerDay: 30,
    deadline: null,
    acceptanceCriteria: null,
    proofType: null,
    verificationMode: type == TaskType.hobby
        ? VerificationMode.acknowledge
        : VerificationMode.full,
    createdAt: '2026-12-03T10:00:00.000Z',
  );
}

RoutineBlock _block({
  required String id,
  required String taskId,
  required int day,
  required String start,
  required String end,
  BlockKind kind = BlockKind.flexible,
}) {
  return RoutineBlock(
    id: id,
    taskId: taskId,
    day: day,
    start: start,
    end: end,
    kind: kind,
  );
}

GenerateResult _draft({
  String? routineId = 'routine-1',
  int version = 3,
  List<RoutineBlock> blocks = const [],
  List<Violation> violations = const [],
  int iterations = 0,
  List<Violation> residual = const [],
}) {
  return GenerateResult(
    routineId: routineId,
    version: version,
    status: 'draft',
    blocks: blocks,
    violations: violations,
    iterations: iterations,
    residual: residual,
    questions: const [],
  );
}

GenerateResult _needsQuestions(List<String> questions) {
  return GenerateResult(
    routineId: null,
    version: null,
    status: 'needs_questions',
    blocks: const [],
    violations: const [],
    iterations: 0,
    residual: const [],
    questions: questions,
  );
}

// Pumping ----------------------------------------------------------------------

Future<void> pumpReview(
  WidgetTester tester, {
  required RoutineRepository routineRepository,
  TaskRepository? taskRepository,
  SettingsRepository? settingsRepository,
}) async {
  await tester.pumpWidget(
    MaterialApp(
      theme: buildAppTheme(),
      home: RoutineReviewScreen(
        routineRepository: routineRepository,
        taskRepository: taskRepository ?? _FakeTaskRepository(),
        settingsRepository: settingsRepository ?? _FakeSettingsRepository(),
      ),
    ),
  );
  await tester.pumpAndSettle();
}

/// Taps "Generate routine" and waits for the scripted result to render.
Future<void> generateDraft(WidgetTester tester) async {
  await tester.tap(find.widgetWithText(FilledButton, 'Generate routine'));
  await tester.pumpAndSettle();
}

// Tests ------------------------------------------------------------------------

void main() {
  final tasks = [
    _task(id: 'task-1', title: 'Thesis chapter', type: TaskType.obligation),
    _task(id: 'task-2', title: 'Guitar practice', type: TaskType.hobby),
    _task(id: 'task-3', title: 'Groceries', type: TaskType.obligation),
  ];

  testWidgets(
      'draft renders its blocks on the correct days of the Mon–Sun grid',
      (WidgetTester tester) async {
    await pumpReview(
      tester,
      routineRepository: _FakeRoutineRepository(results: [
        _draft(blocks: [
          // Day 0 must land in the SUNDAY column — the 0=Sunday contract,
          // even though the grid displays Monday first.
          _block(
              id: 'b1', taskId: 'task-1', day: 0, start: '10:00', end: '11:00'),
          _block(
              id: 'b2', taskId: 'task-2', day: 1, start: '18:00', end: '19:00'),
          _block(
              id: 'b3', taskId: 'task-3', day: 3, start: '09:00', end: '10:00'),
        ]),
      ]),
      taskRepository: _FakeTaskRepository(seed: tasks),
    );
    await generateDraft(tester);

    // All three blocks render with their task titles.
    expect(find.text('Thesis chapter'), findsOneWidget);
    expect(find.text('Guitar practice'), findsOneWidget);
    expect(find.text('Groceries'), findsOneWidget);

    // Each block sits inside its day's column (day number → correct weekday).
    expect(
      find.ancestor(
        of: find.byKey(const ValueKey('block-b1')),
        matching: find.byKey(const ValueKey('day-column-0')),
      ),
      findsOneWidget,
    );
    expect(
      find.ancestor(
        of: find.byKey(const ValueKey('block-b2')),
        matching: find.byKey(const ValueKey('day-column-1')),
      ),
      findsOneWidget,
    );
    expect(
      find.ancestor(
        of: find.byKey(const ValueKey('block-b3')),
        matching: find.byKey(const ValueKey('day-column-3')),
      ),
      findsOneWidget,
    );

    // Display order is Monday-first while day numbers stay 0 = Sunday:
    // the Monday column sits left of the Sunday column.
    final monday = tester.getCenter(find.byKey(const ValueKey('day-column-1')));
    final sunday = tester.getCenter(find.byKey(const ValueKey('day-column-0')));
    expect(monday.dx, lessThan(sunday.dx));

    // The available-hours window frames the grid (07:00–23:00 from settings).
    expect(find.text('07:00'), findsOneWidget);
    expect(find.text('23:00'), findsOneWidget);

    // Task-type legend (color is never the only indicator).
    expect(find.text('Obligation'), findsOneWidget);
    expect(find.text('Hobby'), findsOneWidget);

    // A clean draft shows no fixer panel.
    expect(find.text('Conflicts the fixer couldn\'t resolve'), findsNothing);
  });

  testWidgets('Accept posts the id and the screen transitions to active',
      (WidgetTester tester) async {
    final repository = _FakeRoutineRepository(results: [
      _draft(
        routineId: 'routine-1',
        version: 3,
        blocks: [
          _block(
              id: 'b1', taskId: 'task-1', day: 1, start: '09:00', end: '11:00'),
        ],
      ),
      _draft(
        routineId: 'routine-1',
        version: 4,
        blocks: [
          _block(
              id: 'b2', taskId: 'task-2', day: 2, start: '09:00', end: '11:00'),
        ],
      ),
    ]);
    await pumpReview(
      tester,
      routineRepository: repository,
      taskRepository: _FakeTaskRepository(seed: tasks),
    );
    await generateDraft(tester);

    expect(find.text('Draft v3'), findsOneWidget);
    expect(find.widgetWithText(FilledButton, 'Accept'), findsOneWidget);
    expect(find.widgetWithText(OutlinedButton, 'Regenerate'), findsOneWidget);

    await tester.tap(find.widgetWithText(FilledButton, 'Accept'));
    await tester.pumpAndSettle();

    expect(repository.acceptedIds, ['routine-1']);
    expect(find.text('Active'), findsOneWidget);
    expect(find.widgetWithText(FilledButton, 'Accept'), findsNothing);

    // Regenerate posts the id and swaps in the new draft version.
    await tester.tap(find.widgetWithText(OutlinedButton, 'Regenerate'));
    await tester.pumpAndSettle();

    expect(repository.regeneratedIds, ['routine-1']);
    expect(find.text('Draft v4'), findsOneWidget);
    expect(find.widgetWithText(FilledButton, 'Accept'), findsOneWidget);
  });

  testWidgets(
      'residual violations render in the fixer panel with their messages',
      (WidgetTester tester) async {
    await pumpReview(
      tester,
      routineRepository: _FakeRoutineRepository(results: [
        _draft(
          blocks: [
            _block(
                id: 'b1',
                taskId: 'task-1',
                day: 1,
                start: '09:00',
                end: '11:00'),
          ],
          iterations: 2,
          residual: const [
            Violation(
              rule: 'overlap',
              blockId: 'b1',
              message: 'Blocks 09:00–11:00 and 10:00–12:00 overlap on Monday',
            ),
            Violation(
              rule: 'capacity',
              blockId: 'b1',
              message: 'Monday exceeds the available-hours window',
            ),
          ],
        ),
      ]),
      taskRepository: _FakeTaskRepository(seed: tasks),
    );
    await generateDraft(tester);

    // Spec §6 graceful degradation: iterations + residual surfaced verbatim.
    expect(find.text('Conflicts the fixer couldn\'t resolve'), findsOneWidget);
    expect(find.text('Fixer ran 2 times · 2 remain'), findsOneWidget);
    expect(
      find.text('Blocks 09:00–11:00 and 10:00–12:00 overlap on Monday'),
      findsOneWidget,
    );
    expect(
      find.text('Monday exceeds the available-hours window'),
      findsOneWidget,
    );
    expect(find.text('overlap'), findsOneWidget);
    expect(find.text('capacity'), findsOneWidget);
  });

  testWidgets('the unrealistic flow posts the reason for the block',
      (WidgetTester tester) async {
    final repository = _FakeRoutineRepository(results: [
      _draft(blocks: [
        _block(
            id: 'b1', taskId: 'task-1', day: 1, start: '09:00', end: '11:00'),
      ]),
    ]);
    await pumpReview(
      tester,
      routineRepository: repository,
      taskRepository: _FakeTaskRepository(seed: tasks),
    );
    await generateDraft(tester);

    await tester.ensureVisible(
      find.descendant(
        of: find.byKey(const ValueKey('block-b1')),
        matching: find.byTooltip('Block options'),
      ),
    );
    await tester.tap(
      find.descendant(
        of: find.byKey(const ValueKey('block-b1')),
        matching: find.byTooltip('Block options'),
      ),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.text('This block was unrealistic…'));
    await tester.pumpAndSettle();

    expect(find.byKey(const Key('unrealistic-reason-field')), findsOneWidget);

    await tester.enterText(
      find.byKey(const Key('unrealistic-reason-field')),
      'Guitar at 6am is unreal',
    );
    await tester.tap(find.widgetWithText(FilledButton, 'Send reason'));
    await tester.pumpAndSettle();

    expect(repository.unrealisticReports, [
      ['routine-1', 'b1', 'Guitar at 6am is unreal'],
    ]);
    expect(find.byKey(const Key('unrealistic-reason-field')), findsNothing);

    // Confirmation is announced, then dismissed (clear the auto-hide timer).
    expect(
      find.text(
        'Reason sent — the next routine will take it into account.',
      ),
      findsOneWidget,
    );
    await tester.pump(const Duration(seconds: 5));
    await tester.pumpAndSettle();
  });

  testWidgets('a needs_questions round can be answered and then renders',
      (WidgetTester tester) async {
    final repository = _FakeRoutineRepository(results: [
      _needsQuestions(const ['What time do your guitar lessons start?']),
      _draft(blocks: [
        _block(
            id: 'b1', taskId: 'task-2', day: 1, start: '18:00', end: '19:00'),
      ]),
    ]);
    await pumpReview(
      tester,
      routineRepository: repository,
      taskRepository: _FakeTaskRepository(seed: tasks),
    );
    await generateDraft(tester);

    expect(repository.generateAnswers, hasLength(1));
    expect(
      find.text('What time do your guitar lessons start?'),
      findsOneWidget,
    );

    await tester.enterText(
      find.byKey(const Key('answer-field-0')),
      'Lessons start at 18:00',
    );
    await tester.tap(find.widgetWithText(FilledButton, 'Submit answers'));
    await tester.pumpAndSettle();

    expect(repository.generateAnswers, [
      <String>[],
      ['Lessons start at 18:00'],
    ]);
    expect(find.text('Guitar practice'), findsOneWidget);
  });

  group('review hardening (task 11 review fixes)', () {
    testWidgets('a dead session during context load never fires the tasks fetch',
        (WidgetTester tester) async {
      final taskRepository = _FakeTaskRepository(seed: tasks);
      var expired = 0;

      await tester.pumpWidget(
        MaterialApp(
          theme: buildAppTheme(),
          home: RoutineReviewScreen(
            routineRepository: _FakeRoutineRepository(),
            taskRepository: taskRepository,
            settingsRepository: _ExpiredSettingsRepository(),
            onSessionExpired: () => expired++,
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(expired, 1);
      // The doomed second request must never go out on a dead session.
      expect(taskRepository.fetchAllCalls, 0);
    });

    testWidgets('a server-reported generation failure shows its own message',
        (WidgetTester tester) async {
      final repository = _FakeRoutineRepository()
        ..generateError = const ApiException(
          statusCode: 422,
          message: '{"error":"generation_failed"}',
        );
      await pumpReview(tester, routineRepository: repository);
      await generateDraft(tester);

      expect(
        find.text(
          'The generator couldn\'t build a routine from your tasks. '
          'Try again, or add more detail to them.',
        ),
        findsOneWidget,
      );
      expect(find.text('Check your connection and try again.'), findsNothing);
    });

    testWidgets('Accept stays disabled when the result carries no routineId',
        (WidgetTester tester) async {
      await pumpReview(
        tester,
        routineRepository: _FakeRoutineRepository(results: [
          _draft(routineId: null, version: 1),
        ]),
        taskRepository: _FakeTaskRepository(seed: tasks),
      );
      await generateDraft(tester);

      final accept = tester.widget<FilledButton>(
        find.widgetWithText(FilledButton, 'Accept'),
      );
      expect(accept.onPressed, isNull);
    });
  });

  group('navigation entries (shell wiring)', () {
    testWidgets('TasksScreen exposes the Routine entry point when wired',
        (WidgetTester tester) async {
      var opened = 0;
      await tester.pumpWidget(
        MaterialApp(
          theme: buildAppTheme(),
          home: TasksScreen(
            repository: _FakeTaskRepository(),
            onOpenRoutine: () => opened++,
          ),
        ),
      );
      await tester.pumpAndSettle();

      await tester.tap(find.byTooltip('Routine'));
      await tester.pumpAndSettle();

      expect(opened, 1);
    });

    testWidgets('TasksScreen exposes the Settings entry point when wired',
        (WidgetTester tester) async {
      var opened = 0;
      await tester.pumpWidget(
        MaterialApp(
          theme: buildAppTheme(),
          home: TasksScreen(
            repository: _FakeTaskRepository(),
            onOpenSettings: () => opened++,
          ),
        ),
      );
      await tester.pumpAndSettle();

      await tester.tap(find.byTooltip('Settings'));
      await tester.pumpAndSettle();

      expect(opened, 1);
    });
  });
}
