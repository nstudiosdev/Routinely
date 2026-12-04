import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:app/core/api_client.dart';
import 'package:app/core/session_store.dart';
import 'package:app/features/auth/login_screen.dart';
import 'package:app/features/routine/routine_review_screen.dart';
import 'package:app/features/settings/settings_screen.dart';
import 'package:app/features/tasks/tasks_screen.dart';
import 'package:app/main.dart';

// Real-shell navigation ---------------------------------------------------------
// Drives `_RoutineAppState`'s ACTUAL callbacks through the public widget path
// (tap the AppBar entries it wires), not the closures handed to TasksScreen.
// Regression gate for the Task 11 review Critical: resolving the Navigator
// through a context that sits above it throws "Navigator operation requested
// with a context that does not include a Navigator" and navigation never
// happens.

http.Response _json(Object? body, [int status = 200]) => http.Response(
      jsonEncode(body),
      status,
      headers: {'content-type': 'application/json'},
    );

void main() {
  late http.Client httpClient;

  setUp(() {
    SharedPreferences.setMockInitialValues(<String, Object>{});
  });

  tearDown(() {
    httpClient.close();
  });

  /// The REAL shell with a scripted worker behind it: session issuance,
  /// empty lists, and — when [expireOnGenerate] — a dead session answering
  /// the generate call so session expiry can be exercised end to end.
  RoutineApp shellApp({bool expireOnGenerate = false}) {
    httpClient = MockClient((request) async {
      final path = request.url.path;
      final method = request.method;
      if (method == 'POST' && path == '/api/auth/session') {
        return _json({'session_token': 'shell-session'});
      }
      if (method == 'GET' && path == '/api/tasks') {
        return _json({'tasks': []});
      }
      if (method == 'GET' && path == '/api/settings') {
        return _json({
          'settings': {
            'availableHoursStart': '07:00',
            'availableHoursEnd': '23:00',
          },
        });
      }
      if (expireOnGenerate &&
          method == 'POST' &&
          path == '/api/routines/generate') {
        // The worker's answer to a rejected session.
        return _json({'error': 'missing bearer token'}, 401);
      }
      return _json({'error': 'unexpected request: $method $path'}, 500);
    });
    return RoutineApp(
      apiClient: ApiClient(
        baseUrl: 'https://worker.test',
        http: httpClient,
        store: SessionStore(),
        idTokenFlow: () async => 'fake-google-id-token',
      ),
    );
  }

  /// Signs in through the real LoginScreen and lands on TasksScreen.
  Future<void> signIn(WidgetTester tester) async {
    await tester.pumpWidget(shellApp());
    await tester.pumpAndSettle();

    expect(find.byType(LoginScreen), findsOneWidget);
    await tester.tap(find.text('Continue with Google'));
    await tester.pumpAndSettle();

    expect(find.byType(TasksScreen), findsOneWidget);
  }

  testWidgets('sign-in → AppBar Routine entry pushes the review screen',
      (WidgetTester tester) async {
    await signIn(tester);
    expect(find.byType(RoutineReviewScreen), findsNothing);

    await tester.tap(find.byTooltip('Routine'));
    await tester.pumpAndSettle();

    // Pushed by `_RoutineAppState._openRoutine` — the real callback.
    expect(find.byType(RoutineReviewScreen), findsOneWidget);
  });

  testWidgets('sign-in → AppBar Settings entry pushes the settings screen',
      (WidgetTester tester) async {
    await signIn(tester);
    expect(find.byType(SettingsScreen), findsNothing);

    await tester.tap(find.byTooltip('Settings'));
    await tester.pumpAndSettle();

    expect(find.byType(SettingsScreen), findsOneWidget);
  });

  testWidgets(
      'session expiry from a pushed screen pops back to the sign-in gate',
      (WidgetTester tester) async {
    await tester.pumpWidget(shellApp(expireOnGenerate: true));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Continue with Google'));
    await tester.pumpAndSettle();
    expect(find.byType(TasksScreen), findsOneWidget);

    await tester.tap(find.byTooltip('Routine'));
    await tester.pumpAndSettle();
    expect(find.byType(RoutineReviewScreen), findsOneWidget);

    // Generate hits the dead session → `_returnToSignIn` must popUntil(first)
    // and flip the shell back to the login gate.
    await tester.tap(find.widgetWithText(FilledButton, 'Generate routine'));
    await tester.pumpAndSettle();

    expect(find.byType(RoutineReviewScreen), findsNothing);
    expect(find.byType(TasksScreen), findsNothing);
    expect(find.byType(LoginScreen), findsOneWidget);
  });
}
