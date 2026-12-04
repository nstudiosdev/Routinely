import '../core/api_client.dart';

// Models -----------------------------------------------------------------------

/// A validation violation — mirrors the worker's `Violation` shape
/// (`worker/src/validate/rules.ts`): `rule` / `blockId` / `message`.
class Violation {
  const Violation({
    required this.rule,
    required this.blockId,
    required this.message,
  });

  factory Violation.fromJson(Map<String, dynamic> json) => Violation(
        rule: json['rule'] as String,
        blockId: json['blockId'] as String,
        message: json['message'] as String,
      );

  /// One of `overlap`, `fixed_collision`, `capacity`, `deadline`, `orphan`.
  final String rule;
  final String blockId;
  final String message;
}

/// Whether a block may be moved by the fixer (`fixed` = pinned).
enum BlockKind { fixed, flexible }

/// One scheduled block — mirrors the worker's `ScheduleBlock` row shape.
class RoutineBlock {
  const RoutineBlock({
    required this.id,
    required this.taskId,
    required this.day,
    required this.start,
    required this.end,
    required this.kind,
  });

  factory RoutineBlock.fromJson(Map<String, dynamic> json) => RoutineBlock(
        id: json['id'] as String,
        taskId: json['taskId'] as String?,
        // 0 = Sunday … 6 = Saturday — the cross-language day contract
        // (worker DAY_OF_WEEK_LABELS; Dart mirror: kDayOfWeekLabels in
        // features/routine/week_calendar.dart).
        day: (json['day'] as num).toInt(),
        start: json['start'] as String,
        end: json['end'] as String,
        kind: json['kind'] == 'fixed' ? BlockKind.fixed : BlockKind.flexible,
      );

  final String id;
  final String? taskId;

  /// 0 = Sunday … 6 = Saturday (worker `day_of_week` convention).
  final int day;
  final String start; // 'HH:MM'
  final String end; // 'HH:MM'
  final BlockKind kind;
}

/// One response of the generation flow — both arms (Task 8 + 10b):
///
///  - `draft`        → a persisted version (`routineId`, `blocks`) whose
///                     `violations`/`residual` report what validation still
///                     flags after the bounded fixer (`iterations`).
///  - `needs_questions` → no routine row (`routineId`/`version` null, no
///                     `blocks` key on the wire), clarifying `questions`,
///                     `iterations: 0`, `residual: []`.
class GenerateResult {
  const GenerateResult({
    required this.routineId,
    required this.version,
    required this.status,
    required this.blocks,
    required this.violations,
    required this.iterations,
    required this.residual,
    required this.questions,
  });

  factory GenerateResult.fromJson(Map<String, dynamic> json) {
    final status = json['status'];
    if (status is! String || status.isEmpty) {
      throw const FormatException('response missing status');
    }

    // `blocks` is absent (not empty) on the needs_questions arm; a draft
    // without blocks is a broken response and must fail loudly.
    final rawBlocks = json['blocks'];
    List<RoutineBlock> blocks;
    if (rawBlocks == null) {
      if (status == 'draft') {
        throw const FormatException('response missing blocks');
      }
      blocks = const [];
    } else if (rawBlocks is List) {
      blocks = [
        for (final block in rawBlocks)
          RoutineBlock.fromJson(block as Map<String, dynamic>),
      ];
    } else {
      throw const FormatException('response blocks is not a list');
    }

    return GenerateResult(
      routineId: json['routineId'] as String?,
      version: (json['version'] as num?)?.toInt(),
      status: status,
      blocks: blocks,
      violations: _violationsFrom(json['violations']),
      iterations: (json['iterations'] as num?)?.toInt() ?? 0,
      residual: _violationsFrom(json['residual']),
      questions: [
        if (json['questions'] is List)
          for (final question in json['questions'] as List) question as String,
      ],
    );
  }

  static List<Violation> _violationsFrom(Object? raw) {
    if (raw is! List) return const [];
    return [
      for (final violation in raw)
        Violation.fromJson(violation as Map<String, dynamic>),
    ];
  }

  final String? routineId;
  final int? version;

  /// `'draft'` or `'needs_questions'`.
  final String status;
  final List<RoutineBlock> blocks;
  final List<Violation> violations;

  /// How many times the bounded fixer loop ran (0–3, spec §6).
  final int iterations;

  /// What the fixer could NOT repair — surfaced to the user, never silently
  /// accepted (spec §6 graceful degradation).
  final List<Violation> residual;

  /// Clarifying questions (max one round) — only on `needs_questions`.
  final List<String> questions;

  bool get isDraft => status == 'draft';
  bool get needsQuestions => status == 'needs_questions';
}

// Routine repository -----------------------------------------------------------

/// REST access to the worker's routine endpoints (Task 8's routes).
///
/// All requests go through [ApiClient.request] (bearer token attached, 401 →
/// [SessionExpiredException]); non-2xx responses surface as [ApiException].
class RoutineRepository {
  RoutineRepository({required this.api});

  final ApiClient api;

  /// `POST /api/routines/generate`. [answers] carries the replies to a
  /// previous `needs_questions` round (at most one round, spec §4).
  Future<GenerateResult> generate({List<String> answers = const []}) async {
    final body = await api.request<Map<String, dynamic>>(
      'POST',
      '/api/routines/generate',
      body: {'answers': answers},
    );
    return GenerateResult.fromJson(body);
  }

  /// `POST /api/routines/:id/regenerate` — new version = MAX(version)+1; the
  /// previous routine row is never mutated (spec §4: history preserved).
  Future<GenerateResult> regenerate(
    String id, {
    List<String> answers = const [],
  }) async {
    final body = await api.request<Map<String, dynamic>>(
      'POST',
      '/api/routines/$id/regenerate',
      body: {'answers': answers},
    );
    return GenerateResult.fromJson(body);
  }

  /// `POST /api/routines/:id/accept` (204) — the ONLY transition into
  /// `active`; any previously active version becomes `superseded`.
  Future<void> accept(String id) async {
    await api.request<dynamic>('POST', '/api/routines/$id/accept');
  }

  /// `POST /api/routines/:id/blocks/:blockId/unrealistic` `{ reason }` (202)
  /// — stored as `replan_feedback`, consumed by the NEXT generation.
  Future<void> reportUnrealistic(
    String id,
    String blockId,
    String reason,
  ) async {
    await api.request<dynamic>(
      'POST',
      '/api/routines/$id/blocks/$blockId/unrealistic',
      body: {'reason': reason},
    );
  }
}

// Settings repository ----------------------------------------------------------

/// The available-hours window stored in `profiles.settings`.
class AvailableHours {
  const AvailableHours({required this.start, required this.end});

  /// Edges as 'HH:MM'; both empty when nothing is stored yet.
  final String start;
  final String end;

  /// False when either edge is unset — the caller falls back to its default
  /// window instead of rendering an empty grid.
  bool get isSet => start.isNotEmpty && end.isNotEmpty;
}

/// REST access to `GET/PUT /api/settings` (Task 11's worker route).
class SettingsRepository {
  SettingsRepository({required this.api});

  final ApiClient api;

  /// `GET /api/settings` → the stored window (empty strings when unset).
  Future<AvailableHours> fetch() async {
    final body = await api.request<Map<String, dynamic>>(
      'GET',
      '/api/settings',
    );
    final settings = body['settings'];
    if (settings is! Map<String, dynamic>) {
      throw const FormatException('response missing settings');
    }
    return AvailableHours(
      start: settings['availableHoursStart'] as String? ?? '',
      end: settings['availableHoursEnd'] as String? ?? '',
    );
  }

  /// `PUT /api/settings` — both edges always sent together (the worker
  /// rejects a partial body with 422).
  Future<void> save({required String start, required String end}) async {
    await api.request<Map<String, dynamic>>(
      'PUT',
      '/api/settings',
      body: {'availableHoursStart': start, 'availableHoursEnd': end},
    );
  }
}
