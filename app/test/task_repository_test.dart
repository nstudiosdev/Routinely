import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:app/core/api_client.dart';
import 'package:app/core/session_store.dart';
import 'package:app/data/task_repository.dart';

void main() {
  late SessionStore store;

  setUp(() {
    SharedPreferences.setMockInitialValues(<String, Object>{});
    store = SessionStore();
  });

  TaskRepository repositoryWith(http.Client client) => TaskRepository(
        api: ApiClient(
          baseUrl: 'https://worker.test',
          http: client,
          store: store,
        ),
      );

  // The worker's Task JSON shape — all 13 fields (queries.ts `Task`).
  final taskJson = <String, Object?>{
    'id': 'task-1',
    'title': 'Learn guitar',
    'description': '',
    'type': 'hobby',
    'source': 'manual',
    'weight': null,
    'estHoursPerWeek': 3.0,
    'estMinutesPerDay': 30,
    'deadline': null,
    'acceptanceCriteria': 'Play one song',
    'proofType': null,
    'verificationMode': 'acknowledge',
    'createdAt': '2026-12-03T10:00:00.000Z',
  };

  group('TaskRepository', () {
    test('create posts the draft and parses the created Task', () async {
      final repository = repositoryWith(MockClient((request) async {
        expect(request.method, 'POST');
        expect(request.url.toString(), 'https://worker.test/api/tasks');
        expect(
          jsonDecode(request.body),
          {
            'title': 'Learn guitar',
            'description': '',
            'type': 'hobby',
            'source': 'manual',
            'estHoursPerWeek': 3.0,
            'estMinutesPerDay': 30,
            'deadline': null,
            'acceptanceCriteria': 'Play one song',
            'proofType': null,
          },
        );
        return http.Response(
          jsonEncode({'task': taskJson}),
          201,
          headers: {'content-type': 'application/json'},
        );
      }));

      final task = await repository.create(
        const TaskDraft(
          title: 'Learn guitar',
          type: TaskType.hobby,
          estHoursPerWeek: 3,
          estMinutesPerDay: 30,
          acceptanceCriteria: 'Play one song',
        ),
      );

      expect(task.id, 'task-1');
      expect(task.title, 'Learn guitar');
      expect(task.type, TaskType.hobby);
      expect(task.source, TaskSource.manual);
      expect(task.weight, isNull);
      expect(task.estHoursPerWeek, 3);
      expect(task.estMinutesPerDay, 30);
      expect(task.acceptanceCriteria, 'Play one song');
      expect(task.verificationMode, VerificationMode.acknowledge);
      expect(task.createdAt, '2026-12-03T10:00:00.000Z');
    });

    test('server 422 → ValidationException carrying the server message',
        () async {
      final repository = repositoryWith(MockClient((_) async {
        return http.Response(
          jsonEncode({'error': 'title: title must not be empty'}),
          422,
          headers: {'content-type': 'application/json'},
        );
      }));

      await expectLater(
        repository.create(const TaskDraft(title: '', type: TaskType.obligation)),
        throwsA(
          isA<ValidationException>().having(
            (error) => error.message,
            'message',
            'title: title must not be empty',
          ),
        ),
      );
    });

    test('fetchAll parses the { tasks } list', () async {
      final repository = repositoryWith(MockClient((request) async {
        expect(request.method, 'GET');
        expect(request.url.toString(), 'https://worker.test/api/tasks');
        return http.Response(
          jsonEncode({
            'tasks': [
              taskJson,
              {...taskJson, 'id': 'task-2', 'title': 'Thesis chapter', 'type': 'obligation'},
            ],
          }),
          200,
          headers: {'content-type': 'application/json'},
        );
      }));

      final tasks = await repository.fetchAll();

      expect(tasks, hasLength(2));
      expect(tasks[0].id, 'task-1');
      expect(tasks[1].title, 'Thesis chapter');
      expect(tasks[1].type, TaskType.obligation);
    });

    test('update PATCHes the form fields and parses the returned Task',
        () async {
      final repository = repositoryWith(MockClient((request) async {
        expect(request.method, 'PATCH');
        expect(request.url.toString(), 'https://worker.test/api/tasks/task-1');
        expect(
          jsonDecode(request.body),
          {
            'title': 'Learn guitar in 4 weeks',
            'type': 'hobby',
            'estHoursPerWeek': 4.0,
            'estMinutesPerDay': 45,
            'deadline': null,
            'acceptanceCriteria': 'Play one song',
          },
        );
        return http.Response(
          jsonEncode({
            'task': {
              ...taskJson,
              'title': 'Learn guitar in 4 weeks',
              'estHoursPerWeek': 4.0,
              'estMinutesPerDay': 45,
            },
          }),
          200,
          headers: {'content-type': 'application/json'},
        );
      }));

      final task = await repository.update(
        'task-1',
        const TaskPatch(
          title: 'Learn guitar in 4 weeks',
          type: TaskType.hobby,
          estHoursPerWeek: 4,
          estMinutesPerDay: 45,
          acceptanceCriteria: 'Play one song',
        ),
      );

      expect(task.title, 'Learn guitar in 4 weeks');
      expect(task.estMinutesPerDay, 45);
    });

    test('remove DELETEs the task and tolerates the 204 empty body', () async {
      final repository = repositoryWith(MockClient((request) async {
        expect(request.method, 'DELETE');
        expect(request.url.toString(), 'https://worker.test/api/tasks/task-1');
        return http.Response('', 204);
      }));

      await repository.remove('task-1');
    });

    test('non-422 API errors propagate as ApiException', () async {
      final repository = repositoryWith(MockClient((_) async {
        return http.Response(
          jsonEncode({'error': 'task not found'}),
          404,
          headers: {'content-type': 'application/json'},
        );
      }));

      await expectLater(
        repository.update(
          'nope',
          const TaskPatch(
            title: 'x',
            type: TaskType.obligation,
            estHoursPerWeek: 1,
            estMinutesPerDay: 1,
          ),
        ),
        throwsA(isA<ApiException>().having((error) => error.statusCode, 'status', 404)),
      );
    });
  });
}
