import 'dart:typed_data';

import 'package:syncfusion_flutter_pdf/pdf.dart';

import '../core/api_client.dart';

// Errors -----------------------------------------------------------------------

/// The picked file yielded no extractable text — nothing to summarize.
class EmptyDocumentException implements Exception {
  const EmptyDocumentException();

  @override
  String toString() => 'EmptyDocumentException';
}

// Types ------------------------------------------------------------------------

/// Extracts plain text from a picked document's raw bytes — injectable so
/// tests never parse a real PDF (Task 7 brief: extraction mocked at the
/// uploader boundary). Bytes, not a filesystem `File`: Flutter Web never has
/// a path (Task 12a).
typedef DocumentTextExtractor = Future<String> Function(Uint8List bytes);

/// Lifecycle of a `task_documents` row (mirrors the worker's `DocumentState`).
enum DocumentStatus { pending, cached, failed }

/// One chip row from `GET /api/tasks/:id/documents`.
class TaskDocument {
  const TaskDocument({
    required this.documentId,
    required this.filename,
    required this.status,
    required this.error,
    required this.summary,
  });

  factory TaskDocument.fromJson(Map<String, dynamic> json) => TaskDocument(
        documentId: json['documentId'] as String,
        filename: json['filename'] as String,
        status: DocumentStatus.values.byName(json['status'] as String),
        error: json['error'] as String?,
        summary: json['summary'] as String? ?? '',
      );

  final String documentId;
  final String filename;
  final DocumentStatus status;
  final String? error; // set when status is failed (the worker's error TEXT)
  final String summary; // set when status is cached
}

// Extraction -------------------------------------------------------------------

/// Pure-Dart PDF text extraction (syncfusion) — runs on the client, never in
/// the Worker (spec: PDF parsing must not run in the 10 ms-CPU Worker).
/// Works directly from [bytes], so it is identical on web, desktop, mobile.
Future<String> extractPdfText(Uint8List bytes) async {
  final document = PdfDocument(inputBytes: bytes);
  try {
    return PdfTextExtractor(document).extractText();
  } finally {
    document.dispose();
  }
}

// Uploader ---------------------------------------------------------------------

/// Document intake (Task 7): client-side extraction + text upload.
///
/// The Worker never receives a file — only pre-extracted `{ filename, text }`.
/// Retries are idempotent server-side (documentId = hash of task + filename),
/// so re-POSTing the same text can never create a duplicate row.
class DocumentUploader {
  DocumentUploader({
    required this.api,
    DocumentTextExtractor? extractor,
  }) : _extractor = extractor ?? extractPdfText;

  final ApiClient api;
  final DocumentTextExtractor _extractor;

  /// Extracts text from the picked document's [bytes] in-process, then
  /// uploads it for [taskId] under [filename].
  /// Returns the `documentId` of the accepted (202, `pending`) row.
  Future<String> extractAndUpload(
    Uint8List bytes,
    String taskId,
    String filename,
  ) async {
    final text = await _extractor(bytes);
    return uploadText(taskId, filename, text);
  }

  /// Uploads already-extracted [text] — also the retry path: re-POSTing the
  /// same text under the same filename is idempotent (same documentId).
  Future<String> uploadText(String taskId, String filename, String text) async {
    if (text.trim().isEmpty) throw const EmptyDocumentException();
    final body = await api.request<Map<String, dynamic>>(
      'POST',
      '/api/tasks/$taskId/documents',
      body: {'filename': filename, 'text': text},
    );
    final documentId = body['documentId'];
    if (documentId is! String) {
      throw const FormatException('response missing documentId');
    }
    return documentId;
  }

  /// The attach sheet's chip data, oldest first.
  Future<List<TaskDocument>> fetchDocuments(String taskId) async {
    final body = await api.request<Map<String, dynamic>>(
      'GET',
      '/api/tasks/$taskId/documents',
    );
    final documents = body['documents'];
    if (documents is! List) {
      throw const FormatException('response missing documents');
    }
    return [
      for (final row in documents)
        TaskDocument.fromJson(row as Map<String, dynamic>),
    ];
  }
}
