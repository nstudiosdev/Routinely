import 'dart:typed_data';

import 'package:file_picker/file_picker.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/api_client.dart';
import '../../core/theme.dart';
import '../../data/document_uploader.dart';

// Types -------------------------------------------------------------------------

/// One picked PDF: the raw bytes plus the filename the worker keys on.
///
/// Flutter Web's `file_picker` resolves a blob with no filesystem path, so
/// the entire attach contract is bytes-based (Task 12a — the old `File`-bound
/// contract silently no-op'd on web).
class PickedDocument {
  const PickedDocument({required this.filename, required this.bytes});

  final String filename;
  final Uint8List bytes;
}

/// Opens the platform picker for one PDF; `null` when the user cancels.
/// Injectable so widget tests never touch the platform channel.
typedef DocumentPicker = Future<PickedDocument?> Function();

// Entry point -------------------------------------------------------------------

/// Presents the attach-document sheet over [context].
///
/// [pickFile] defaults to the real `file_picker` dialog; [onSessionExpired]
/// fires after the sheet has closed itself on a 401 (the caller, the task
/// editor, then closes itself before handing navigation back — same order as
/// `TaskEditor._submit`).
Future<void> showAttachDocumentSheet({
  required BuildContext context,
  required String taskId,
  required DocumentUploader uploader,
  DocumentPicker? pickFile,
  VoidCallback? onSessionExpired,
}) {
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    showDragHandle: true,
    backgroundColor: AppColors.surface,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(AppRadius.lg)),
    ),
    builder: (sheetContext) => AttachDocumentSheet(
      taskId: taskId,
      uploader: uploader,
      pickFile: pickFile,
      onSessionExpired: onSessionExpired,
    ),
  );
}

// Sheet -------------------------------------------------------------------------

enum _LoadStatus { loading, ready, error }

/// Per-task document intake (Task 7): pick a PDF, watch it upload, and see a
/// chip per document (pending → cached, or failed with a retry affordance).
class AttachDocumentSheet extends StatefulWidget {
  const AttachDocumentSheet({
    super.key,
    required this.taskId,
    required this.uploader,
    this.pickFile,
    this.onSessionExpired,
  });

  final String taskId;
  final DocumentUploader uploader;

  /// Overrides the platform file picker (tests).
  final DocumentPicker? pickFile;

  /// Called after the sheet pops itself on a 401.
  final VoidCallback? onSessionExpired;

  @override
  State<AttachDocumentSheet> createState() => _AttachDocumentSheetState();
}

class _AttachDocumentSheetState extends State<AttachDocumentSheet> {
  _LoadStatus _status = _LoadStatus.loading;
  List<TaskDocument> _documents = const [];
  String? _loadError; // first-load failure (full error state)
  String? _actionError; // pick/upload failure (inline banner)
  bool _busy = false; // extraction/upload in flight

  /// Documents picked this session, keyed by filename — retry re-uploads the
  /// remembered bytes so the same text is re-POSTed (idempotent server-side).
  final Map<String, PickedDocument> _knownDocuments = {};

  @override
  void initState() {
    super.initState();
    _refresh(isFirstLoad: true);
  }

  // Data -----------------------------------------------------------------------

  Future<void> _refresh({bool isFirstLoad = false}) async {
    try {
      final documents = await widget.uploader.fetchDocuments(widget.taskId);
      if (!mounted) return;
      setState(() {
        _documents = documents;
        _status = _LoadStatus.ready;
        _loadError = null;
      });
    } on SessionExpiredException {
      _handleSessionExpired();
    } catch (_) {
      if (!mounted) return;
      if (isFirstLoad) {
        setState(() {
          _status = _LoadStatus.error;
          _loadError = "Couldn't load your documents. Check your connection and try again.";
        });
      } else {
        setState(() {
          _actionError = "Couldn't refresh the document list. Check your connection and try again.";
        });
      }
    }
  }

  void _handleSessionExpired() {
    if (!mounted) return;
    Navigator.of(context).pop();
    widget.onSessionExpired?.call();
  }

  // Actions --------------------------------------------------------------------

  Future<void> _attach() async {
    final document = await _pick();
    if (document == null || !mounted) return; // user cancelled
    await _upload(document);
  }

  Future<void> _retry(TaskDocument document) async {
    // Remembered bytes → the same text is re-POSTed; otherwise re-pick (the
    // same file re-POSTs the same text under the same filename hash).
    final picked = _knownDocuments[document.filename] ?? await _pick();
    if (picked == null || !mounted) return;
    await _upload(picked);
  }

  Future<PickedDocument?> _pick() async {
    final pick = widget.pickFile ?? _pickPdf;
    try {
      return await pick();
    } catch (_) {
      if (!mounted) return null;
      setState(() {
        _actionError = "Couldn't open the file picker. Please try again.";
      });
      return null;
    }
  }

  Future<void> _upload(PickedDocument document) async {
    if (document.bytes.isEmpty) {
      // The pick resolved to nothing readable — surface it instead of
      // silently doing nothing (Task 12a: no silent no-op on web).
      _setActionError(
        "Couldn't read that file. It may be empty or damaged — please try again.",
      );
      return;
    }
    setState(() {
      _busy = true;
      _actionError = null;
    });
    try {
      await widget.uploader.extractAndUpload(
        document.bytes,
        widget.taskId,
        document.filename,
      );
      _knownDocuments[document.filename] = document;
      await _refresh();
    } on EmptyDocumentException {
      _setActionError("Couldn't read any text from that file. It may not be a valid PDF.");
    } on SessionExpiredException {
      _handleSessionExpired();
    } catch (_) {
      _setActionError("Couldn't attach that document. Check your connection and try again.");
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  void _setActionError(String message) {
    if (!mounted) return;
    setState(() => _actionError = message);
  }

  // Build -----------------------------------------------------------------------

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.only(
        left: AppSpacing.lg,
        right: AppSpacing.lg,
        top: AppSpacing.sm,
        bottom: MediaQuery.viewInsetsOf(context).bottom + AppSpacing.lg,
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          _buildHeader(),
          const SizedBox(height: AppSpacing.md),
          if (_actionError != null) ...[
            _ErrorBanner(message: _actionError!),
            const SizedBox(height: AppSpacing.md),
          ],
          _buildAttachButton(),
          if (_busy) ...[
            const SizedBox(height: AppSpacing.sm),
            const LinearProgressIndicator(key: Key('upload-progress')),
          ],
          const SizedBox(height: AppSpacing.md),
          _buildBody(),
        ],
      ),
    );
  }

  Widget _buildHeader() {
    return Row(
      children: [
        const Expanded(child: Text('Documents', style: AppTypography.title)),
        IconButton(
          key: const Key('refresh-documents'),
          onPressed: _busy ? null : () => _refresh(),
          tooltip: 'Refresh documents',
          icon: const Icon(Icons.refresh_rounded, size: 20),
        ),
      ],
    );
  }

  Widget _buildAttachButton() {
    return OutlinedButton.icon(
      key: const Key('attach-document'),
      onPressed: _busy ? null : _attach,
      icon: const Icon(Icons.attach_file_rounded, size: 18),
      label: const Text('Attach document'),
    );
  }

  Widget _buildBody() {
    switch (_status) {
      case _LoadStatus.loading:
        return Padding(
          padding: const EdgeInsets.symmetric(vertical: AppSpacing.xl),
          child: Center(
            child: Semantics(
              label: 'Loading documents',
              child: const SizedBox(
                width: 24,
                height: 24,
                child: CircularProgressIndicator(strokeWidth: 2.5),
              ),
            ),
          ),
        );
      case _LoadStatus.error:
        return _StatusBlock(
          icon: Icons.error_outline_rounded,
          message: _loadError ?? 'Something went wrong.',
          actionLabel: 'Try again',
          onAction: () {
            setState(() {
              _status = _LoadStatus.loading;
              _loadError = null;
            });
            _refresh(isFirstLoad: true);
          },
        );
      case _LoadStatus.ready:
        if (_documents.isEmpty) {
          return _StatusBlock(
            icon: Icons.attach_file_rounded,
            message: 'No documents yet. Attach a PDF syllabus or notes to get its facts extracted.',
          );
        }
        return Flexible(
          child: ListView(
            shrinkWrap: true,
            children: [for (final document in _documents) _DocumentChip(document: document, onRetry: _busy ? null : () => _retry(document))],
          ),
        );
    }
  }
}

// Chip --------------------------------------------------------------------------

class _DocumentChip extends StatelessWidget {
  const _DocumentChip({required this.document, required this.onRetry});

  final TaskDocument document;
  final VoidCallback? onRetry;

  @override
  Widget build(BuildContext context) {
    return Container(
      key: Key('document-chip-${document.filename}'),
      margin: const EdgeInsets.only(bottom: AppSpacing.sm),
      padding: const EdgeInsets.all(AppSpacing.md),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(AppRadius.md),
        border: Border.all(color: AppColors.border),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _statusIcon(),
          const SizedBox(width: AppSpacing.sm),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(document.filename, style: AppTypography.label),
                const SizedBox(height: AppSpacing.xs),
                _statusLine(),
              ],
            ),
          ),
          if (document.status == DocumentStatus.failed)
            IconButton(
              key: Key('retry-${document.filename}'),
              onPressed: onRetry,
              tooltip: 'Retry',
              icon: const Icon(Icons.refresh_rounded, size: 20),
            ),
        ],
      ),
    );
  }

  Widget _statusIcon() {
    switch (document.status) {
      case DocumentStatus.pending:
        return const Icon(
          Icons.schedule_rounded,
          size: 20,
          color: AppColors.mutedForeground,
        );
      case DocumentStatus.cached:
        return const Icon(
          Icons.check_circle_rounded,
          size: 20,
          color: AppColors.accent,
        );
      case DocumentStatus.failed:
        return const Icon(
          Icons.error_outline_rounded,
          size: 20,
          color: AppColors.destructive,
        );
    }
  }

  Widget _statusLine() {
    switch (document.status) {
      case DocumentStatus.pending:
        return const Text('Summarizing…', style: AppTypography.caption);
      case DocumentStatus.cached:
        return Text(
          document.summary.isEmpty ? 'Ready' : document.summary,
          style: AppTypography.caption,
          maxLines: 2,
          overflow: TextOverflow.ellipsis,
        );
      case DocumentStatus.failed:
        return Text(
          document.error ?? 'Summarizing failed.',
          style: AppTypography.caption.copyWith(color: AppColors.destructive),
        );
    }
  }
}

// Shared blocks -------------------------------------------------------------------

/// Centered icon + message (+ optional action) for the error/empty states.
class _StatusBlock extends StatelessWidget {
  const _StatusBlock({
    required this.icon,
    required this.message,
    this.actionLabel,
    this.onAction,
  });

  final IconData icon;
  final String message;
  final String? actionLabel;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: AppSpacing.lg),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            ExcludeSemantics(
              child: Icon(icon, size: 32, color: AppColors.mutedForeground),
            ),
            const SizedBox(height: AppSpacing.sm),
            Text(
              message,
              textAlign: TextAlign.center,
              style: AppTypography.caption,
            ),
            if (actionLabel != null) ...[
              const SizedBox(height: AppSpacing.md),
              FilledButton(onPressed: onAction, child: Text(actionLabel!)),
            ],
          ],
        ),
      ),
    );
  }
}

/// Inline failure above the actions: announced to assistive tech, named
/// problem + recovery, never color-only.
class _ErrorBanner extends StatelessWidget {
  const _ErrorBanner({required this.message});

  final String message;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      liveRegion: true,
      child: Container(
        padding: const EdgeInsets.symmetric(
          horizontal: AppSpacing.md,
          vertical: AppSpacing.sm,
        ),
        decoration: BoxDecoration(
          color: AppColors.destructiveTint,
          borderRadius: BorderRadius.circular(AppRadius.sm),
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Icon(
              Icons.error_outline,
              size: 20,
              color: AppColors.destructive,
            ),
            const SizedBox(width: AppSpacing.sm),
            Expanded(child: Text(message, style: AppTypography.body)),
          ],
        ),
      ),
    );
  }
}

// Default picker -------------------------------------------------------------------

/// Real `file_picker` flow: one PDF, resolved to raw bytes. Flutter Web never
/// exposes a filesystem path (blob-backed result), so bytes are the contract
/// (Task 12a); `readAsBytes()` resolves the file identically on desktop and
/// mobile. Returns `null` only when the user cancels.
Future<PickedDocument?> _pickPdf() async {
  final results = await FilePicker.pickFiles(
    type: FileType.custom,
    allowedExtensions: ['pdf'],
    dialogTitle: 'Pick a PDF document',
  );
  if (results.isEmpty) return null; // user cancelled
  final picked = results.first;
  return PickedDocument(
    filename: picked.name,
    bytes: await picked.readAsBytes(),
  );
}
