import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';
import 'package:syncfusion_flutter_pdf/pdf.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:app/core/api_client.dart';
import 'package:app/core/session_store.dart';
import 'package:app/data/document_uploader.dart';

// The PDF extractor is mocked at the DocumentUploader boundary (Task 7 brief):
// unit tests never parse a real PDF, they inject synthetic extracted text.
void main() {
  late SessionStore store;

  setUp(() {
    SharedPreferences.setMockInitialValues(<String, Object>{});
    store = SessionStore();
  });

  DocumentUploader uploaderWith(
    http.Client client, {
    DocumentTextExtractor? extractor,
  }) =>
      DocumentUploader(
        api: ApiClient(
          baseUrl: 'https://worker.test',
          http: client,
          store: store,
        ),
        extractor: extractor,
      );

  group('DocumentUploader', () {
    test('extractAndUpload extracts text from the picked bytes, then POSTs {filename, text}',
        () async {
      Uint8List? extractedBytes;
      final client = MockClient((request) async {
        expect(request.method, 'POST');
        expect(
          request.url.toString(),
          'https://worker.test/api/tasks/task-1/documents',
        );
        expect(jsonDecode(request.body), {
          'filename': 'syllabus.pdf',
          'text': 'CS101: weekly labs due every Friday.',
        });
        return http.Response(
          jsonEncode({'documentId': 'doc-abc', 'status': 'pending'}),
          202,
          headers: {'content-type': 'application/json'},
        );
      });

      final uploader = uploaderWith(
        client,
        extractor: (bytes) async {
          extractedBytes = bytes;
          return 'CS101: weekly labs due every Friday.';
        },
      );

      // The picker hands over raw bytes — no filesystem path exists on web.
      final bytes = Uint8List.fromList([1, 2, 3, 4]);
      final documentId = await uploader.extractAndUpload(bytes, 'task-1', 'syllabus.pdf');

      expect(documentId, 'doc-abc');
      expect(extractedBytes, same(bytes));
    });

    test('extractPdfText parses a PDF held purely in memory (web bytes path)',
        () async {
      // Build a real PDF from bytes via syncfusion, then re-extract from those
      // bytes — proving extraction never needs a filesystem File / disk path.
      final source = PdfDocument();
      final page = source.pages.add();
      page.graphics.drawString(
        'CS101: weekly labs due every Friday.',
        PdfStandardFont(PdfFontFamily.helvetica, 12),
      );
      final saved = await source.save();
      source.dispose();

      final text = await extractPdfText(Uint8List.fromList(saved));

      expect(text, contains('CS101: weekly labs due every Friday.'));
    });

    test('uploadText rejects blank extracted text without hitting the network',
        () async {
      final uploader = uploaderWith(
        MockClient((_) async => fail('must not be called')),
      );

      await expectLater(
        uploader.uploadText('task-1', 'syllabus.pdf', '   \n'),
        throwsA(isA<EmptyDocumentException>()),
      );
    });

    test('fetchDocuments parses the chip rows from GET /documents', () async {
      final uploader = uploaderWith(MockClient((request) async {
        expect(request.method, 'GET');
        expect(
          request.url.toString(),
          'https://worker.test/api/tasks/task-1/documents',
        );
        return http.Response(
          jsonEncode({
            'documents': [
              {
                'documentId': 'doc-1',
                'filename': 'syllabus.pdf',
                'status': 'cached',
                'error': null,
                'summary': 'Weekly labs due Friday.',
              },
              {
                'documentId': 'doc-2',
                'filename': 'notes.pdf',
                'status': 'failed',
                'error': 'NIM unavailable',
                'summary': '',
              },
              {
                'documentId': 'doc-3',
                'filename': 'slides.pdf',
                'status': 'pending',
                'error': null,
                'summary': '',
              },
            ],
          }),
          200,
          headers: {'content-type': 'application/json'},
        );
      }));

      final documents = await uploader.fetchDocuments('task-1');

      expect(documents, hasLength(3));
      expect(documents[0].documentId, 'doc-1');
      expect(documents[0].filename, 'syllabus.pdf');
      expect(documents[0].status, DocumentStatus.cached);
      expect(documents[0].summary, 'Weekly labs due Friday.');
      expect(documents[0].error, isNull);
      expect(documents[1].status, DocumentStatus.failed);
      expect(documents[1].error, 'NIM unavailable');
      expect(documents[2].status, DocumentStatus.pending);
    });

    test('non-2xx responses propagate as ApiException', () async {
      final uploader = uploaderWith(MockClient((_) async {
        return http.Response(
          jsonEncode({'error': 'task not found'}),
          404,
          headers: {'content-type': 'application/json'},
        );
      }));

      await expectLater(
        uploader.uploadText('nope', 'a.pdf', 'text'),
        throwsA(isA<ApiException>().having((e) => e.statusCode, 'status', 404)),
      );
    });
  });
}
