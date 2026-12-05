import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:app/core/api_client.dart';
import 'package:app/core/session_store.dart';
import 'package:app/core/theme.dart';
import 'package:app/data/document_uploader.dart';
import 'package:app/data/task_repository.dart';
import 'package:app/features/tasks/attach_document_sheet.dart';
import 'package:app/features/tasks/task_editor.dart';

// Fake worker -------------------------------------------------------------------
// In-memory stand-in for POST/GET /api/tasks/:id/documents. POSTs are recorded
// (the retry test compares bodies); rows are keyed by filename so a re-POST
// replaces the row — the idempotency the worker guarantees via the filename
// hash. `statusOnPost` simulates the queue having already processed the row
// by the time the sheet refreshes.

class _FakeServer {
  _FakeServer({this.statusOnPost = 'pending'});

  final String statusOnPost;
  final posted = <Map<String, dynamic>>[];
  final documents = <String, Map<String, dynamic>>{};

  /// When set, POST responses wait here so tests can observe the busy state.
  Completer<void>? gatePost;

  Future<http.Response> handle(http.Request request) async {
    if (request.method == 'POST') {
      final body = jsonDecode(request.body) as Map<String, dynamic>;
      posted.add(body);
      final gate = gatePost;
      if (gate != null) await gate.future;
      final filename = body['filename'] as String;
      documents[filename] = {
        'documentId': 'doc-$filename',
        'filename': filename,
        'status': statusOnPost,
        'error': statusOnPost == 'failed' ? 'NIM unavailable (mocked)' : null,
        'summary': '',
      };
      // The worker always answers 202 pending on acceptance.
      return _json({'documentId': 'doc-$filename', 'status': 'pending'}, 202);
    }
    if (request.method == 'GET') {
      return _json({'documents': documents.values.toList()}, 200);
    }
    return _json({'error': 'not found'}, 404);
  }

  http.Response _json(Map<String, dynamic> body, int status) => http.Response(
        jsonEncode(body),
        status,
        headers: {'content-type': 'application/json'},
      );
}

// Helpers ------------------------------------------------------------------------

const _extractedText = 'CS101: weekly labs due every Friday.';

/// Stand-in for the bytes a web/desktop picker resolves: no path, no File.
final _pickBytes = Uint8List.fromList([37, 80, 68, 70]); // %PDF

PickedDocument _pickedPdf({Uint8List? bytes}) => PickedDocument(
      filename: 'syllabus.pdf',
      bytes: bytes ?? _pickBytes,
    );

/// Captures the bytes the sheet forwards to extraction (identity-checked).
Uint8List? _extractedBytes;

Future<String> _fakeExtractor(Uint8List bytes) async {
  _extractedBytes = bytes;
  return _extractedText;
}

DocumentUploader _uploaderWith(_FakeServer server, SessionStore store) {
  return DocumentUploader(
    api: ApiClient(
      baseUrl: 'https://worker.test',
      http: MockClient(server.handle),
      store: store,
    ),
    extractor: _fakeExtractor,
  );
}

/// Pumps a launcher button that opens the sheet through its real route.
Future<void> _pumpLauncher(
  WidgetTester tester, {
  required DocumentUploader uploader,
  required DocumentPicker pickFile,
}) async {
  await tester.pumpWidget(
    MaterialApp(
      theme: buildAppTheme(),
      home: Builder(
        builder: (context) => Scaffold(
          body: Center(
            child: FilledButton(
              key: const Key('open-sheet'),
              onPressed: () => showAttachDocumentSheet(
                context: context,
                taskId: 'task-1',
                uploader: uploader,
                pickFile: pickFile,
              ),
              child: const Text('Open documents'),
            ),
          ),
        ),
      ),
    ),
  );
}

// Tests ---------------------------------------------------------------------------

void main() {
  late SessionStore store;

  setUp(() {
    SharedPreferences.setMockInitialValues(<String, Object>{});
    store = SessionStore();
    _extractedBytes = null;
  });

  group('AttachDocumentSheet', () {
    testWidgets(
        'picking a file extracts its text, POSTs {filename, text} and shows the pending chip with progress',
        (tester) async {
      final server = _FakeServer();
      server.gatePost = Completer<void>();
      var pickCount = 0;
      final uploader = _uploaderWith(server, store);

      await _pumpLauncher(
        tester,
        uploader: uploader,
        pickFile: () async {
          pickCount++;
          return _pickedPdf();
        },
      );
      await tester.tap(find.byKey(const Key('open-sheet')));
      await tester.pumpAndSettle();

      // Initial load: GET returned no rows → empty state.
      expect(find.textContaining('No documents yet'), findsOneWidget);

      await tester.tap(find.text('Attach document'));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 100));

      // Busy: extraction/upload in flight — progress shown, action disabled.
      expect(pickCount, 1);
      expect(find.byType(LinearProgressIndicator), findsOneWidget);
      expect(
        tester.widget<OutlinedButton>(find.byType(OutlinedButton)).onPressed,
        isNull,
      );

      server.gatePost!.complete();
      await tester.pumpAndSettle();

      // The POST carried the pre-extracted text — never a file. The extractor
      // received the very bytes the picker handed over.
      expect(_extractedBytes, same(_pickBytes));
      expect(server.posted, [
        {'filename': 'syllabus.pdf', 'text': _extractedText},
      ]);

      // Refreshed chip list: one pending document.
      expect(find.textContaining('No documents yet'), findsNothing);
      expect(find.byKey(const Key('document-chip-syllabus.pdf')), findsOneWidget);
      expect(find.text('Summarizing…'), findsOneWidget);
      expect(find.text('syllabus.pdf'), findsOneWidget);
    });

    testWidgets(
        'failed chip shows retry; retry re-POSTs the same text without re-picking',
        (tester) async {
      final server = _FakeServer(statusOnPost: 'failed');
      var pickCount = 0;
      final uploader = _uploaderWith(server, store);

      await _pumpLauncher(
        tester,
        uploader: uploader,
        pickFile: () async {
          pickCount++;
          return _pickedPdf();
        },
      );
      await tester.tap(find.byKey(const Key('open-sheet')));
      await tester.pumpAndSettle();

      await tester.tap(find.text('Attach document'));
      await tester.pumpAndSettle();
      expect(server.posted, hasLength(1));

      // The refresh shows the failed chip with its error and a retry affordance.
      expect(find.text('NIM unavailable (mocked)'), findsOneWidget);
      final retry = find.byKey(const Key('retry-syllabus.pdf'));
      expect(retry, findsOneWidget);

      await tester.tap(retry);
      await tester.pumpAndSettle();

      // Retry re-POSTs the identical body (idempotent by filename hash
      // server-side) and did not open the picker again — the file is remembered.
      expect(pickCount, 1);
      expect(server.posted, hasLength(2));
      expect(server.posted[1], server.posted[0]);
    });

    testWidgets(
        'a pick that yields no usable bytes shows an error and uploads nothing',
        (tester) async {
      final server = _FakeServer();
      final uploader = _uploaderWith(server, store);

      // The web-era failure mode: a "file" arrives with nothing readable in
      // it (no path, no bytes) — must never be a silent no-op.
      await _pumpLauncher(
        tester,
        uploader: uploader,
        pickFile: () async => _pickedPdf(bytes: Uint8List(0)),
      );
      await tester.tap(find.byKey(const Key('open-sheet')));
      await tester.pumpAndSettle();

      await tester.tap(find.text('Attach document'));
      await tester.pumpAndSettle();

      expect(find.textContaining("Couldn't read that file"), findsOneWidget);
      expect(server.posted, isEmpty);
      expect(_extractedBytes, isNull); // extraction never ran
      expect(find.byType(LinearProgressIndicator), findsNothing);
      expect(
        tester.widget<OutlinedButton>(find.byType(OutlinedButton)).onPressed,
        isNotNull, // not stuck busy
      );
    });

    testWidgets('a cancelled pick stays silent — no banner, no upload',
        (tester) async {
      final server = _FakeServer();
      final uploader = _uploaderWith(server, store);

      await _pumpLauncher(
        tester,
        uploader: uploader,
        pickFile: () async => null,
      );
      await tester.tap(find.byKey(const Key('open-sheet')));
      await tester.pumpAndSettle();

      await tester.tap(find.text('Attach document'));
      await tester.pumpAndSettle();

      expect(find.textContaining("Couldn't"), findsNothing);
      expect(server.posted, isEmpty);
    });

    testWidgets('a failing file picker surfaces the error banner',
        (tester) async {
      final server = _FakeServer();
      final uploader = _uploaderWith(server, store);

      await _pumpLauncher(
        tester,
        uploader: uploader,
        pickFile: () async => throw StateError('platform channel dead'),
      );
      await tester.tap(find.byKey(const Key('open-sheet')));
      await tester.pumpAndSettle();

      await tester.tap(find.text('Attach document'));
      await tester.pumpAndSettle();

      expect(
        find.text("Couldn't open the file picker. Please try again."),
        findsOneWidget,
      );
      expect(server.posted, isEmpty);
    });

    testWidgets('extraction failure shows an error banner, never a no-op',
        (tester) async {
      final server = _FakeServer();
      final uploader = DocumentUploader(
        api: ApiClient(
          baseUrl: 'https://worker.test',
          http: MockClient(server.handle),
          store: store,
        ),
        extractor: (bytes) async => throw FormatException('unreadable PDF'),
      );

      await _pumpLauncher(
        tester,
        uploader: uploader,
        pickFile: () async => _pickedPdf(),
      );
      await tester.tap(find.byKey(const Key('open-sheet')));
      await tester.pumpAndSettle();

      await tester.tap(find.text('Attach document'));
      await tester.pumpAndSettle();

      expect(
        find.textContaining("Couldn't attach that document"),
        findsOneWidget,
      );
      expect(server.posted, isEmpty);
    });

    testWidgets('a PDF that extracts to no text shows the empty-text banner',
        (tester) async {
      final server = _FakeServer();
      final uploader = DocumentUploader(
        api: ApiClient(
          baseUrl: 'https://worker.test',
          http: MockClient(server.handle),
          store: store,
        ),
        extractor: (bytes) async => '   \n',
      );

      await _pumpLauncher(
        tester,
        uploader: uploader,
        pickFile: () async => _pickedPdf(),
      );
      await tester.tap(find.byKey(const Key('open-sheet')));
      await tester.pumpAndSettle();

      await tester.tap(find.text('Attach document'));
      await tester.pumpAndSettle();

      expect(
        find.text("Couldn't read any text from that file. It may not be a valid PDF."),
        findsOneWidget,
      );
      expect(server.posted, isEmpty);
    });

    testWidgets('editor exposes a paperclip that opens the sheet (edit mode only)',
        (tester) async {
      final server = _FakeServer();
      final repository = _FakeRepository(
        ApiClient(
          baseUrl: 'https://worker.test',
          http: MockClient(server.handle),
          store: store,
        ),
      );

      // Edit mode: paperclip present, opens the documents sheet.
      await tester.pumpWidget(
        MaterialApp(
          theme: buildAppTheme(),
          home: TaskEditor(repository: repository, task: _task()),
        ),
      );
      expect(find.byTooltip('Attach documents'), findsOneWidget);

      await tester.tap(find.byTooltip('Attach documents'));
      await tester.pumpAndSettle();
      expect(find.text('Documents'), findsOneWidget);
      expect(find.text('Attach document'), findsOneWidget);

      // Create mode: no task id yet → no attach affordance.
      await tester.pumpWidget(
        MaterialApp(
          theme: buildAppTheme(),
          home: TaskEditor(repository: repository),
        ),
      );
      expect(find.byTooltip('Attach documents'), findsNothing);
    });
  });
}

// Fake repository ------------------------------------------------------------------
// Only `api` is exercised by these tests (the editor builds the sheet's
// uploader from it); the CRUD methods are never reached.

class _FakeRepository implements TaskRepository {
  _FakeRepository(this.api);

  @override
  final ApiClient api;

  @override
  Future<List<Task>> fetchAll() async => const [];

  @override
  Future<Task> create(TaskDraft draft) async => throw UnimplementedError();

  @override
  Future<Task> update(String id, TaskPatch patch) async =>
      throw UnimplementedError();

  @override
  Future<void> remove(String id) async {}
}

Task _task() {
  return const Task(
    id: 'task-1',
    title: 'Learn guitar',
    description: '',
    type: TaskType.hobby,
    source: TaskSource.manual,
    weight: null,
    estHoursPerWeek: 3,
    estMinutesPerDay: 30,
    deadline: null,
    acceptanceCriteria: 'Play one song',
    proofType: null,
    verificationMode: VerificationMode.acknowledge,
    createdAt: '2026-12-03T10:00:00.000Z',
  );
}
