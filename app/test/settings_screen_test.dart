import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:app/core/api_client.dart';
import 'package:app/core/session_store.dart';
import 'package:app/core/theme.dart';
import 'package:app/data/routine_repository.dart';
import 'package:app/features/settings/settings_screen.dart';

void main() {
  late SessionStore store;

  setUp(() {
    SharedPreferences.setMockInitialValues(<String, Object>{});
    store = SessionStore();
  });

  SettingsRepository repositoryWith(http.Client client) => SettingsRepository(
        api: ApiClient(
          baseUrl: 'https://worker.test',
          http: client,
          store: store,
        ),
      );

  http.Response jsonResponse(Object? body, [int status = 200]) => http.Response(
        jsonEncode(body),
        status,
        headers: {'content-type': 'application/json'},
      );

  /// GET /api/settings response for a stored window.
  Map<String, Object?> windowResponse(String start, String end) => {
        'settings': {
          'availableHoursStart': start,
          'availableHoursEnd': end,
        },
      };

  Future<void> pumpSettings(WidgetTester tester, SettingsRepository repo) async {
    await tester.pumpWidget(
      MaterialApp(
        theme: buildAppTheme(),
        home: SettingsScreen(repository: repo),
      ),
    );
    await tester.pumpAndSettle();
  }

  String textOfField(WidgetTester tester, String key) {
    final editable = tester.widget<EditableText>(
      find.descendant(
        of: find.byKey(Key(key)),
        matching: find.byType(EditableText),
      ),
    );
    return editable.controller.text;
  }

  testWidgets('loads the stored window from GET /api/settings',
      (WidgetTester tester) async {
    final repo = repositoryWith(MockClient((request) async {
      expect(request.method, 'GET');
      expect(request.url.toString(), 'https://worker.test/api/settings');
      return jsonResponse(windowResponse('07:00', '23:00'));
    }));

    await pumpSettings(tester, repo);

    expect(textOfField(tester, 'settings-start-field'), '07:00');
    expect(textOfField(tester, 'settings-end-field'), '23:00');
  });

  testWidgets('an unset window starts empty (nothing is invented)',
      (WidgetTester tester) async {
    final repo = repositoryWith(MockClient((request) async {
      return jsonResponse(windowResponse('', ''));
    }));

    await pumpSettings(tester, repo);

    expect(textOfField(tester, 'settings-start-field'), '');
    expect(textOfField(tester, 'settings-end-field'), '');
  });

  testWidgets('invalid times show inline errors and PUT nothing',
      (WidgetTester tester) async {
    var putCalls = 0;
    final repo = repositoryWith(MockClient((request) async {
      if (request.method == 'PUT') {
        putCalls += 1;
        fail('must not PUT an invalid window');
      }
      return jsonResponse(windowResponse('07:00', '23:00'));
    }));
    await pumpSettings(tester, repo);

    await tester.enterText(
      find.byKey(const Key('settings-start-field')),
      '7am',
    );
    await tester.tap(find.widgetWithText(FilledButton, 'Save settings'));
    await tester.pumpAndSettle();

    expect(
      find.text('Enter a time as HH:MM — for example 07:00.'),
      findsOneWidget,
    );
    expect(putCalls, 0);
  });

  testWidgets('an end before the start shows an ordering error, no PUT',
      (WidgetTester tester) async {
    var putCalls = 0;
    final repo = repositoryWith(MockClient((request) async {
      if (request.method == 'PUT') {
        putCalls += 1;
        fail('must not PUT an inverted window');
      }
      return jsonResponse(windowResponse('07:00', '23:00'));
    }));
    await pumpSettings(tester, repo);

    await tester.enterText(
      find.byKey(const Key('settings-end-field')),
      '06:00',
    );
    await tester.tap(find.widgetWithText(FilledButton, 'Save settings'));
    await tester.pumpAndSettle();

    expect(
      find.text('Available until must be after available from.'),
      findsOneWidget,
    );
    expect(putCalls, 0);
  });

  testWidgets('a valid window PUTs both edges and confirms the save',
      (WidgetTester tester) async {
    Object? putBody;
    final repo = repositoryWith(MockClient((request) async {
      if (request.method == 'PUT') {
        expect(request.url.toString(), 'https://worker.test/api/settings');
        putBody = jsonDecode(request.body);
        return jsonResponse(windowResponse('07:00', '22:00'));
      }
      return jsonResponse(windowResponse('07:00', '23:00'));
    }));
    await pumpSettings(tester, repo);

    await tester.enterText(
      find.byKey(const Key('settings-end-field')),
      '22:00',
    );
    await tester.tap(find.widgetWithText(FilledButton, 'Save settings'));
    await tester.pumpAndSettle();

    expect(putBody, {
      'availableHoursStart': '07:00',
      'availableHoursEnd': '22:00',
    });
    expect(find.text('Settings saved.'), findsOneWidget);

    // Let the confirmation auto-dismiss so no timer outlives the test.
    await tester.pump(const Duration(seconds: 5));
    await tester.pumpAndSettle();
  });
}
