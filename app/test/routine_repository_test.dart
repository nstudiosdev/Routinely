import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:app/core/api_client.dart';
import 'package:app/core/session_store.dart';
import 'package:app/data/routine_repository.dart';

void main() {
  late SessionStore store;

  setUp(() {
    SharedPreferences.setMockInitialValues(<String, Object>{});
    store = SessionStore();
  });

  RoutineRepository repositoryWith(http.Client client) => RoutineRepository(
        api: ApiClient(
          baseUrl: 'https://worker.test',
          http: client,
          store: store,
        ),
      );

  SettingsRepository settingsRepositoryWith(http.Client client) =>
      SettingsRepository(
        api: ApiClient(
          baseUrl: 'https://worker.test',
          http: client,
          store: store,
        ),
      );

  /// A draft-arm response exactly as `POST /api/routines/generate` returns it
  /// (Task 8 + 10b shape: blocks/violations/iterations/residual).
  Map<String, Object?> draftResponse({
    String routineId = 'routine-1',
    int version = 3,
  }) =>
      {
        'routineId': routineId,
        'version': version,
        'status': 'draft',
        'blocks': [
          {
            'id': 'block-a',
            'taskId': 'task-1',
            'day': 1,
            'start': '09:00',
            'end': '11:00',
            'kind': 'flexible',
          },
          {
            'id': 'block-b',
            'taskId': 'task-2',
            'day': 3,
            'start': '18:30',
            'end': '19:30',
            'kind': 'fixed',
          },
        ],
        'violations': [
          {
            'rule': 'overlap',
            'blockId': 'block-a',
            'message': 'Blocks 09:00–11:00 and 10:00–12:00 overlap on Monday',
          },
        ],
        'iterations': 2,
        'residual': [
          {
            'rule': 'capacity',
            'blockId': 'block-b',
            'message': 'Wednesday exceeds the available-hours window',
          },
        ],
      };

  http.Response jsonResponse(Object? body, [int status = 200]) =>
      http.Response(
        jsonEncode(body),
        status,
        headers: {'content-type': 'application/json'},
      );

  group('RoutineRepository.generate', () {
    test('posts answers and parses the draft arm (blocks/violations/residual)',
        () async {
      final repository = repositoryWith(MockClient((request) async {
        expect(request.method, 'POST');
        expect(
          request.url.toString(),
          'https://worker.test/api/routines/generate',
        );
        expect(jsonDecode(request.body), {'answers': <String>[]});
        return jsonResponse(draftResponse());
      }));

      final result = await repository.generate();

      expect(result.routineId, 'routine-1');
      expect(result.version, 3);
      expect(result.status, 'draft');
      expect(result.isDraft, isTrue);

      expect(result.blocks, hasLength(2));
      final first = result.blocks[0];
      expect(first.id, 'block-a');
      expect(first.taskId, 'task-1');
      expect(first.day, 1); // 0 = Sunday … 6 = Saturday (worker contract)
      expect(first.start, '09:00');
      expect(first.end, '11:00');
      expect(first.kind, BlockKind.flexible);
      expect(result.blocks[1].kind, BlockKind.fixed);

      expect(result.violations, hasLength(1));
      expect(result.violations[0].rule, 'overlap');
      expect(result.violations[0].blockId, 'block-a');
      expect(result.violations[0].message, contains('overlap on Monday'));

      expect(result.iterations, 2);
      expect(result.residual, hasLength(1));
      expect(result.residual[0].rule, 'capacity');
      expect(result.residual[0].blockId, 'block-b');
      expect(result.residual[0].message, contains('available-hours window'));
      expect(result.questions, isEmpty);
    });

    test('forwards clarifying-round answers to the generate endpoint',
        () async {
      final repository = repositoryWith(MockClient((request) async {
        expect(
          jsonDecode(request.body),
          {'answers': <String>['Lessons start at 18:00']},
        );
        return jsonResponse(draftResponse());
      }));

      await repository.generate(answers: ['Lessons start at 18:00']);
    });

    test('parses the needs_questions arm (routineId null, no fixer ran)',
        () async {
      final repository = repositoryWith(MockClient((request) async {
        // Mirrors the worker's real needs_questions arm: no `blocks` key at
        // all (routines.ts returns routineId/version null + questions).
        return jsonResponse({
          'routineId': null,
          'version': null,
          'status': 'needs_questions',
          'questions': ['What time do your guitar lessons start?'],
          'violations': <Object>[],
          'iterations': 0,
          'residual': <Object>[],
        });
      }));

      final result = await repository.generate();

      expect(result.status, 'needs_questions');
      expect(result.needsQuestions, isTrue);
      expect(result.routineId, isNull);
      expect(result.version, isNull);
      expect(result.questions,
          ['What time do your guitar lessons start?']);
      expect(result.blocks, isEmpty);
      expect(result.violations, isEmpty);
      expect(result.iterations, 0);
      expect(result.residual, isEmpty);
    });

    test('a draft response without blocks fails loudly (FormatException)',
        () async {
      final repository = repositoryWith(
        MockClient((request) async {
          return jsonResponse({'routineId': 'r', 'status': 'draft'});
        }),
      );

      await expectLater(
        repository.generate(),
        throwsA(isA<FormatException>()),
      );
    });
  });

  group('RoutineRepository.regenerate', () {
    test('POSTs /regenerate for the id and parses the new version', () async {
      final repository = repositoryWith(MockClient((request) async {
        expect(request.method, 'POST');
        expect(
          request.url.toString(),
          'https://worker.test/api/routines/routine-7/regenerate',
        );
        expect(jsonDecode(request.body), {'answers': <String>[]});
        return jsonResponse(draftResponse(routineId: 'routine-8', version: 4));
      }));

      final result = await repository.regenerate('routine-7');

      expect(result.routineId, 'routine-8');
      expect(result.version, 4);
      expect(result.blocks, hasLength(2));
    });
  });

  group('RoutineRepository.accept', () {
    test('POSTs /accept and completes on 204 No Content', () async {
      final repository = repositoryWith(MockClient((request) async {
        expect(request.method, 'POST');
        expect(
          request.url.toString(),
          'https://worker.test/api/routines/routine-1/accept',
        );
        return http.Response('', 204);
      }));

      await repository.accept('routine-1'); // no exception = success
    });

    test('a 404 from the worker surfaces as ApiException', () async {
      final repository = repositoryWith(
        MockClient((request) async {
          return jsonResponse({'error': 'routine not found'}, 404);
        }),
      );

      await expectLater(
        repository.accept('ghost'),
        throwsA(isA<ApiException>()
            .having((e) => e.statusCode, 'statusCode', 404)),
      );
    });
  });

  group('RoutineRepository.reportUnrealistic', () {
    test('POSTs the reason to the block endpoint and completes on 202',
        () async {
      final repository = repositoryWith(MockClient((request) async {
        expect(request.method, 'POST');
        expect(
          request.url.toString(),
          'https://worker.test/api/routines/routine-1/blocks/block-a/unrealistic',
        );
        expect(jsonDecode(request.body), {'reason': 'Guitar at 6am is unreal'});
        return http.Response('', 202);
      }));

      await repository.reportUnrealistic(
        'routine-1',
        'block-a',
        'Guitar at 6am is unreal',
      );
    });
  });

  group('SettingsRepository', () {
    test('fetch GETs /api/settings and parses the window', () async {
      final repository = settingsRepositoryWith(MockClient((request) async {
        expect(request.method, 'GET');
        expect(request.url.toString(), 'https://worker.test/api/settings');
        return jsonResponse({
          'settings': {
            'availableHoursStart': '07:00',
            'availableHoursEnd': '23:00',
          },
        });
      }));

      final settings = await repository.fetch();

      expect(settings.start, '07:00');
      expect(settings.end, '23:00');
    });

    test('fetch reads an unset window as empty strings', () async {
      final repository = settingsRepositoryWith(MockClient((request) async {
        return jsonResponse({
          'settings': {
            'availableHoursStart': '',
            'availableHoursEnd': '',
          },
        });
      }));

      final settings = await repository.fetch();

      expect(settings.start, '');
      expect(settings.end, '');
    });

    test('save PUTs both edges as the window object', () async {
      final repository = settingsRepositoryWith(MockClient((request) async {
        expect(request.method, 'PUT');
        expect(request.url.toString(), 'https://worker.test/api/settings');
        expect(
          jsonDecode(request.body),
          {
            'availableHoursStart': '08:00',
            'availableHoursEnd': '22:30',
          },
        );
        return jsonResponse({
          'settings': {
            'availableHoursStart': '08:00',
            'availableHoursEnd': '22:30',
          },
        });
      }));

      await repository.save(start: '08:00', end: '22:30');
    });

    test('a 422 from the worker surfaces as ApiException', () async {
      final repository = settingsRepositoryWith(MockClient((request) async {
        return jsonResponse(
          {'error': 'availableHoursStart: must be "HH:MM"'},
          422,
        );
      }));

      await expectLater(
        repository.save(start: '7am', end: '23:00'),
        throwsA(isA<ApiException>()
            .having((e) => e.statusCode, 'statusCode', 422)),
      );
    });
  });
}
