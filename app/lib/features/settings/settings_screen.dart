import 'package:material_ui/material_ui.dart';

import '../../core/api_client.dart';
import '../../core/theme.dart';
import '../../data/routine_repository.dart';

/// Available-hours window editor (spec §6: the window lives in
/// `profiles.settings` and frames both generation and the review grid).
/// Visible labels, inline validation, submit feedback — nothing saved on an
/// invalid form.
class SettingsScreen extends StatefulWidget {
  const SettingsScreen({
    super.key,
    required this.repository,
    this.onSessionExpired,
  });

  final SettingsRepository repository;

  /// Bounces the app back to sign-in when the worker rejects the session.
  final VoidCallback? onSessionExpired;

  @override
  State<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends State<SettingsScreen> {
  /// Strict zero-padded 24-hour clock — the same shape the worker accepts.
  static final _hhmm = RegExp(r'^\d{2}:\d{2}$');

  final _formKey = GlobalKey<FormState>();
  final _startController = TextEditingController();
  final _endController = TextEditingController();

  bool _loading = true;
  String? _loadError;
  bool _saving = false;
  String? _saveError;
  bool _sessionExpiredHandled = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _startController.dispose();
    _endController.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _loadError = null;
    });
    try {
      final settings = await widget.repository.fetch();
      if (!mounted) return;
      _startController.text = settings.start;
      _endController.text = settings.end;
      setState(() => _loading = false);
    } on SessionExpiredException {
      _handleSessionExpired();
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _loadError = 'Couldn\'t load your settings. Try again.';
      });
    }
  }

  Future<void> _save() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    setState(() {
      _saving = true;
      _saveError = null;
    });
    try {
      await widget.repository.save(
        start: _startController.text.trim(),
        end: _endController.text.trim(),
      );
      if (!mounted) return;
      setState(() => _saving = false);
      ScaffoldMessenger.of(context)
        ..hideCurrentSnackBar()
        ..showSnackBar(const SnackBar(content: Text('Settings saved.')));
    } on SessionExpiredException {
      _handleSessionExpired();
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _saving = false;
        _saveError = 'Couldn\'t save your settings. Check the times and try '
            'again.';
      });
    }
  }

  void _handleSessionExpired() {
    if (_sessionExpiredHandled || !mounted) return;
    _sessionExpiredHandled = true;
    final callback = widget.onSessionExpired;
    if (callback != null) {
      callback();
    } else {
      setState(() {
        _loading = false;
        _loadError = 'Your session has expired. Sign in again to continue.';
      });
    }
  }

  String? _validateTime(String? value, {required bool isEnd}) {
    final time = (value ?? '').trim();
    if (!_hhmm.hasMatch(time)) {
      return 'Enter a time as HH:MM — for example 07:00.';
    }
    final hours = int.parse(time.substring(0, 2));
    final minutes = int.parse(time.substring(3, 5));
    if (hours > 23 || minutes > 59) {
      return 'Enter a time as HH:MM — for example 07:00.';
    }
    if (isEnd) {
      final start = _startController.text.trim();
      if (_hhmm.hasMatch(start) && time.compareTo(start) <= 0) {
        return 'Available until must be after available from.';
      }
    }
    return null;
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(title: const Text('Settings')),
      body: SafeArea(child: _buildBody()),
    );
  }

  Widget _buildBody() {
    if (_loading) {
      return Center(
        child: Semantics(
          label: 'Loading settings',
          child: const CircularProgressIndicator(),
        ),
      );
    }
    if (_loadError != null) {
      return Center(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(AppSpacing.lg),
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 440),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                const ExcludeSemantics(
                  child: Icon(
                    Icons.error_outline_rounded,
                    size: 40,
                    color: AppColors.mutedForeground,
                  ),
                ),
                const SizedBox(height: AppSpacing.md),
                Text(
                  _loadError!,
                  textAlign: TextAlign.center,
                  style: AppTypography.body.copyWith(
                    color: AppColors.mutedForeground,
                  ),
                ),
                const SizedBox(height: AppSpacing.lg),
                FilledButton(onPressed: _load, child: const Text('Try again')),
              ],
            ),
          ),
        ),
      );
    }
    return Center(
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(AppSpacing.lg),
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 440),
          child: Form(
            key: _formKey,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text('Available hours', style: AppTypography.title),
                const SizedBox(height: AppSpacing.xs),
                Text(
                  'Your routine is planned inside this window. Tasks that '
                  'don\'t fit are flagged as conflicts.',
                  style: AppTypography.body.copyWith(
                    color: AppColors.mutedForeground,
                  ),
                ),
                const SizedBox(height: AppSpacing.lg),
                TextFormField(
                  key: const Key('settings-start-field'),
                  controller: _startController,
                  decoration: const InputDecoration(
                    labelText: 'Available from',
                    hintText: '07:00',
                  ),
                  validator: (value) =>
                      _validateTime(value, isEnd: false),
                ),
                const SizedBox(height: AppSpacing.md),
                TextFormField(
                  key: const Key('settings-end-field'),
                  controller: _endController,
                  decoration: const InputDecoration(
                    labelText: 'Available until',
                    hintText: '23:00',
                  ),
                  validator: (value) => _validateTime(value, isEnd: true),
                ),
                if (_saveError != null) ...[
                  const SizedBox(height: AppSpacing.md),
                  Text(
                    _saveError!,
                    style: AppTypography.caption.copyWith(
                      color: AppColors.destructive,
                    ),
                  ),
                ],
                const SizedBox(height: AppSpacing.lg),
                Row(
                  children: [
                    if (_saving) ...[
                      const SizedBox(
                        width: 20,
                        height: 20,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      ),
                      const SizedBox(width: AppSpacing.sm),
                    ],
                    Expanded(
                      child: FilledButton(
                        onPressed: _saving ? null : _save,
                        child: const Text('Save settings'),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
