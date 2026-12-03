import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:app/core/api_client.dart';
import 'package:app/core/theme.dart';
import 'package:app/data/task_repository.dart';
import 'package:app/features/tasks/task_editor.dart';
import 'package:app/features/tasks/tasks_screen.dart';

// Fake repository ---------------------------------------------------------------
// In-memory stand-in: seeds the list, records what the editor submits.

class _FakeRepository implements TaskRepository {
  _FakeRepository({this.seed = const []});

  final List<Task> seed;

  TaskDraft? lastDraft;
  String? lastUpdatedId;
  TaskPatch? lastPatch;

  @override
  ApiClient get api => throw UnsupportedError('not used by widget tests');

  @override
  Future<List<Task>> fetchAll() async => seed;

  @override
  Future<Task> create(TaskDraft draft) async {
    lastDraft = draft;
    return _task(
      id: 'created-1',
      title: draft.title,
      type: draft.type,
      estHoursPerWeek: draft.estHoursPerWeek,
      estMinutesPerDay: draft.estMinutesPerDay,
      deadline: draft.deadline,
      acceptanceCriteria: draft.acceptanceCriteria,
    );
  }

  @override
  Future<Task> update(String id, TaskPatch patch) async {
    lastUpdatedId = id;
    lastPatch = patch;
    return _task(
      id: id,
      title: patch.title,
      type: patch.type,
      estHoursPerWeek: patch.estHoursPerWeek,
      estMinutesPerDay: patch.estMinutesPerDay,
      deadline: patch.deadline,
      acceptanceCriteria: patch.acceptanceCriteria,
    );
  }

  @override
  Future<void> remove(String id) async {}
}

Task _task({
  required String id,
  required String title,
  required TaskType type,
  double estHoursPerWeek = 0,
  int estMinutesPerDay = 0,
  String? deadline,
  String? acceptanceCriteria,
}) {
  return Task(
    id: id,
    title: title,
    description: '',
    type: type,
    source: TaskSource.manual,
    weight: null,
    estHoursPerWeek: estHoursPerWeek,
    estMinutesPerDay: estMinutesPerDay,
    deadline: deadline,
    acceptanceCriteria: acceptanceCriteria,
    proofType: null,
    verificationMode: type == TaskType.hobby
        ? VerificationMode.acknowledge
        : VerificationMode.full,
    createdAt: '2026-12-03T10:00:00.000Z',
  );
}

// Tests ------------------------------------------------------------------------

void main() {
  Future<void> pumpTasks(
    WidgetTester tester, {
    required TaskRepository repository,
  }) async {
    await tester.pumpWidget(
      MaterialApp(
        theme: buildAppTheme(),
        home: TasksScreen(repository: repository),
      ),
    );
    await tester.pumpAndSettle();
  }

  testWidgets('renders three seeded tasks grouped by type',
      (WidgetTester tester) async {
    await pumpTasks(
      tester,
      repository: _FakeRepository(seed: [
        _task(id: '1', title: 'Thesis chapter', type: TaskType.obligation),
        _task(id: '2', title: 'Guitar practice', type: TaskType.hobby),
        _task(id: '3', title: 'Groceries', type: TaskType.obligation),
      ]),
    );

    expect(find.text('Obligations'), findsOneWidget);
    expect(find.text('Hobbies'), findsOneWidget);
    expect(find.text('Thesis chapter'), findsOneWidget);
    expect(find.text('Guitar practice'), findsOneWidget);
    expect(find.text('Groceries'), findsOneWidget);
  });

  testWidgets('empty state offers the add-task action',
      (WidgetTester tester) async {
    await pumpTasks(tester, repository: _FakeRepository());

    expect(find.text('No tasks yet'), findsOneWidget);
    expect(
      find.text('Add your first task to start building a routine.'),
      findsOneWidget,
    );
    expect(find.text('Add task'), findsWidgets); // empty-state action + FAB
  });

  testWidgets('FAB opens the editor; submit calls create with the form values',
      (WidgetTester tester) async {
    final repository = _FakeRepository(seed: [
      _task(id: '1', title: 'Existing task', type: TaskType.obligation),
    ]);
    await pumpTasks(tester, repository: repository);

    await tester.tap(find.byType(FloatingActionButton));
    await tester.pumpAndSettle();
    expect(find.byType(TaskEditor), findsOneWidget);

    await tester.enterText(
        find.byKey(const Key('task-title-field')), 'Learn Spanish');
    await tester.tap(find.text('Hobby')); // type toggle: obligation → hobby
    await tester.pumpAndSettle();
    await tester.enterText(find.byKey(const Key('task-hours-field')), '2');
    await tester.enterText(find.byKey(const Key('task-minutes-field')), '25');
    await tester.ensureVisible(find.byKey(const Key('task-acceptance-field')));
    await tester.enterText(
        find.byKey(const Key('task-acceptance-field')),
        'Order a coffee in Spanish');

    await tester.tap(find.text('Create task'));
    await tester.pumpAndSettle();

    final draft = repository.lastDraft!;
    expect(draft.title, 'Learn Spanish');
    expect(draft.type, TaskType.hobby);
    expect(draft.estHoursPerWeek, 2);
    expect(draft.estMinutesPerDay, 25);
    expect(draft.acceptanceCriteria, 'Order a coffee in Spanish');

    // The dialog closed and the saved task joined the list.
    expect(find.byType(TaskEditor), findsNothing);
    expect(find.text('Learn Spanish'), findsOneWidget);
  });

  testWidgets('tapping a task opens the editor prefilled; submit calls update',
      (WidgetTester tester) async {
    final repository = _FakeRepository(seed: [
      _task(
        id: 'task-1',
        title: 'Thesis chapter',
        type: TaskType.obligation,
        estHoursPerWeek: 3,
        estMinutesPerDay: 30,
      ),
    ]);
    await pumpTasks(tester, repository: repository);

    await tester.tap(find.text('Thesis chapter'));
    await tester.pumpAndSettle();

    expect(find.byType(TaskEditor), findsOneWidget);
    final titleField = tester.widget<EditableText>(
      find.descendant(
        of: find.byKey(const Key('task-title-field')),
        matching: find.byType(EditableText),
      ),
    );
    expect(titleField.controller.text, 'Thesis chapter');

    await tester.enterText(
        find.byKey(const Key('task-title-field')), 'Thesis chapter v2');
    await tester.tap(find.text('Save changes'));
    await tester.pumpAndSettle();

    expect(repository.lastUpdatedId, 'task-1');
    expect(repository.lastPatch!.title, 'Thesis chapter v2');
    // Merged back into the list without a refetch.
    expect(find.text('Thesis chapter v2'), findsOneWidget);
  });

  testWidgets('submitting without a title shows an inline error and creates nothing',
      (WidgetTester tester) async {
    final repository = _FakeRepository();
    await pumpTasks(tester, repository: repository);

    await tester.tap(find.byType(FloatingActionButton));
    await tester.pumpAndSettle();

    await tester.tap(find.text('Create task'));
    await tester.pumpAndSettle();

    expect(find.text('Enter a title.'), findsOneWidget);
    expect(find.byType(TaskEditor), findsOneWidget); // dialog stays open
    expect(repository.lastDraft, isNull);
  });
}
