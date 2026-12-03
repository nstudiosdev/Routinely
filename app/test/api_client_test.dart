import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:app/core/api_client.dart';
import 'package:app/core/session_store.dart';

void main() {
  late SessionStore store;

  setUp(() {
    SharedPreferences.setMockInitialValues(<String, Object>{});
    store = SessionStore();
  });

  ApiClient clientWith(http.Client httpClient) =>
      ApiClient(baseUrl: 'https://worker.test', http: httpClient, store: store);

  group('request', () {
    test('attaches the stored session as a bearer token', () async {
      await store.write('session-abc');
      final client = clientWith(MockClient((request) async {
        expect(request.method, 'GET');
        expect(request.url.toString(), 'https://worker.test/api/tasks');
        expect(request.headers['Authorization'], 'Bearer session-abc');
        return http.Response(
          '{"tasks": []}',
          200,
          headers: {'content-type': 'application/json'},
        );
      }));

      final body =
          await client.request<Map<String, dynamic>>('GET', '/api/tasks');

      expect(body['tasks'], isEmpty);
    });

    test('sends no Authorization header when no session is stored', () async {
      final client = clientWith(MockClient((request) async {
        expect(request.headers.containsKey('Authorization'), isFalse);
        return http.Response(
          '{"tasks": []}',
          200,
          headers: {'content-type': 'application/json'},
        );
      }));

      await client.request<Map<String, dynamic>>('GET', '/api/tasks');
    });

    test('401 clears the stored session and throws SessionExpiredException',
        () async {
      await store.write('stale-token');
      final client = clientWith(MockClient((_) async {
        return http.Response(
          '{"error": "missing bearer token"}',
          401,
          headers: {'content-type': 'application/json'},
        );
      }));

      await expectLater(
        client.request<Map<String, dynamic>>('GET', '/api/tasks'),
        throwsA(isA<SessionExpiredException>()),
      );
      expect(await store.read(), isNull);
    });
  });

  group('signInWithGoogle', () {
    test('exchanges the Google id token and stores the session_token',
        () async {
      final client = ApiClient(
        baseUrl: 'https://worker.test',
        http: MockClient((request) async {
          expect(request.method, 'POST');
          expect(
            request.url.toString(),
            'https://worker.test/api/auth/session',
          );
          expect(jsonDecode(request.body), {'id_token': 'google-id-token'});
          return http.Response(
            '{"session_token": "fresh-session"}',
            200,
            headers: {'content-type': 'application/json'},
          );
        }),
        store: store,
        idTokenFlow: () async => 'google-id-token',
      );

      await client.signInWithGoogle();

      expect(await store.read(), 'fresh-session');
    });

    test('a rejected id token (401) surfaces as SessionExpiredException',
        () async {
      final client = ApiClient(
        baseUrl: 'https://worker.test',
        http: MockClient((_) async {
          return http.Response(
            '{"error": "invalid id token"}',
            401,
            headers: {'content-type': 'application/json'},
          );
        }),
        store: store,
        idTokenFlow: () async => 'bad-token',
      );

      await expectLater(
        client.signInWithGoogle(),
        throwsA(isA<SessionExpiredException>()),
      );
      expect(await store.read(), isNull);
    });

    test('a cancelled sign-in throws SignInCancelledException', () async {
      final client = ApiClient(
        baseUrl: 'https://worker.test',
        http: MockClient((_) async => fail('must not hit the network')),
        store: store,
        idTokenFlow: () async => null,
      );

      await expectLater(
        client.signInWithGoogle(),
        throwsA(isA<SignInCancelledException>()),
      );
      expect(await store.read(), isNull);
    });
  });
}
