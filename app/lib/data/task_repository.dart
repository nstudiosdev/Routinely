import 'dart:convert';

import '../core/api_client.dart';

// Errors -----------------------------------------------------------------------

/// The server rejected the submitted data (HTTP 422). Carries the worker's
/// validation message, e.g. `title: title must not be empty`.
class ValidationException implements Exception {
  const ValidationException(this.message);

  final String message;

  @override
  String toString() => 'ValidationException: $message';
}

// Enums ------------------------------------------------------------------------

enum TaskType { obligation, hobby }

enum TaskSource { manual, education, work }

enum VerificationMode { full, acknowledge }

// Models -----------------------------------------------------------------------

/// A task as stored by the worker — all 13 fields (mirrors queries.ts `Task`).
class Task {
  const Task({
    required this.id,
    required this.title,
    required this.description,
    required this.type,
    required this.source,
    required this.weight,
    required this.estHoursPerWeek,
    required this.estMinutesPerDay,
    required this.deadline,
    required this.acceptanceCriteria,
    required this.proofType,
    required this.verificationMode,
    required this.createdAt,
  });

  factory Task.fromJson(Map<String, dynamic> json) => Task(
        id: json['id'] as String,
        title: json['title'] as String,
        description: json['description'] as String? ?? '',
        type: TaskType.values.byName(json['type'] as String),
        source: TaskSource.values.byName(json['source'] as String),
        weight: (json['weight'] as num?)?.toInt(),
        estHoursPerWeek: (json['estHoursPerWeek'] as num?)?.toDouble() ?? 0,
        estMinutesPerDay: (json['estMinutesPerDay'] as num?)?.toInt() ?? 0,
        deadline: json['deadline'] as String?,
        acceptanceCriteria: json['acceptanceCriteria'] as String?,
        proofType: json['proofType'] as String?,
        verificationMode:
            VerificationMode.values.byName(json['verificationMode'] as String),
        createdAt: json['createdAt'] as String,
      );

  final String id;
  final String title;
  final String description;
  final TaskType type;
  final TaskSource source;
  final int? weight;
  final double estHoursPerWeek;
  final int estMinutesPerDay;
  final String? deadline; // ISO 8601 timestamp
  final String? acceptanceCriteria;
  final String? proofType;
  final VerificationMode verificationMode;
  final String createdAt;
}

/// Payload for `POST /api/tasks` — the brief's `TaskDraft` body shape.
class TaskDraft {
  const TaskDraft({
    required this.title,
    required this.type,
    this.description = '',
    this.source = TaskSource.manual,
    this.estHoursPerWeek = 0,
    this.estMinutesPerDay = 0,
    this.deadline,
    this.acceptanceCriteria,
    this.proofType,
  });

  final String title;
  final String description;
  final TaskType type;
  final TaskSource source;
  final double estHoursPerWeek;
  final int estMinutesPerDay;
  final String? deadline; // ISO 8601 timestamp
  final String? acceptanceCriteria;
  final String? proofType;

  Map<String, Object?> toJson() => {
        'title': title,
        'description': description,
        'type': type.name,
        'source': source.name,
        'estHoursPerWeek': estHoursPerWeek,
        'estMinutesPerDay': estMinutesPerDay,
        'deadline': deadline,
        'acceptanceCriteria': acceptanceCriteria,
        'proofType': proofType,
      };
}

/// Payload for `PATCH /api/tasks/:id` — the fields the editor manages.
///
/// Every key is always sent: `null` clears `deadline` / `acceptanceCriteria`.
/// Fields outside the editor (description, source, weight, proofType,
/// verificationMode) are not patchable from Phase A's UI and are omitted.
class TaskPatch {
  const TaskPatch({
    required this.title,
    required this.type,
    required this.estHoursPerWeek,
    required this.estMinutesPerDay,
    this.deadline,
    this.acceptanceCriteria,
  });

  final String title;
  final TaskType type;
  final double estHoursPerWeek;
  final int estMinutesPerDay;
  final String? deadline;
  final String? acceptanceCriteria;

  Map<String, Object?> toJson() => {
        'title': title,
        'type': type.name,
        'estHoursPerWeek': estHoursPerWeek,
        'estMinutesPerDay': estMinutesPerDay,
        'deadline': deadline,
        'acceptanceCriteria': acceptanceCriteria,
      };
}

// Repository -------------------------------------------------------------------

/// REST access to the worker's task CRUD endpoints.
///
/// All requests go through [ApiClient.request] (bearer token attached, 401 →
/// [SessionExpiredException]). HTTP 422 responses are re-thrown as
/// [ValidationException] with the server's message; every other non-2xx
/// surfaces as [ApiException].
class TaskRepository {
  TaskRepository({required this.api});

  final ApiClient api;

  Future<List<Task>> fetchAll() async {
    final body = await api.request<Map<String, dynamic>>('GET', '/api/tasks');
    final tasks = body['tasks'];
    if (tasks is! List) throw const FormatException('response missing tasks');
    return [
      for (final task in tasks)
        Task.fromJson(task as Map<String, dynamic>),
    ];
  }

  Future<Task> create(TaskDraft draft) async {
    try {
      final body = await api.request<Map<String, dynamic>>(
        'POST',
        '/api/tasks',
        body: draft.toJson(),
      );
      return _taskFrom(body);
    } on ApiException catch (error) {
      throw _mapError(error);
    }
  }

  Future<Task> update(String id, TaskPatch patch) async {
    try {
      final body = await api.request<Map<String, dynamic>>(
        'PATCH',
        '/api/tasks/$id',
        body: patch.toJson(),
      );
      return _taskFrom(body);
    } on ApiException catch (error) {
      throw _mapError(error);
    }
  }

  Future<void> remove(String id) async {
    try {
      // 204 No Content: ApiClient decodes an empty body as null.
      await api.request<dynamic>('DELETE', '/api/tasks/$id');
    } on ApiException catch (error) {
      throw _mapError(error);
    }
  }

  Task _taskFrom(Map<String, dynamic> body) {
    final task = body['task'];
    if (task is! Map<String, dynamic>) {
      throw const FormatException('response missing task');
    }
    return Task.fromJson(task);
  }

  /// 422 → [ValidationException] (the brief's contract); anything else
  /// propagates unchanged as [ApiException].
  Exception _mapError(ApiException error) {
    if (error.statusCode == 422) {
      return ValidationException(_serverMessage(error.message));
    }
    return error;
  }

  /// Extracts `{ "error": "…" }` from the response body; falls back to the
  /// raw body when it isn't that shape.
  String _serverMessage(String body) {
    try {
      final decoded = jsonDecode(body);
      if (decoded is Map<String, dynamic> && decoded['error'] is String) {
        return decoded['error'] as String;
      }
    } on FormatException {
      // Non-JSON body — use it verbatim.
    }
    return body;
  }
}
