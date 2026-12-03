import 'package:http/http.dart' as http;
import 'package:material_ui/material_ui.dart';

import 'core/api_client.dart';
import 'core/session_store.dart';
import 'core/theme.dart';
import 'features/auth/login_screen.dart';

void main() {
  runApp(const RoutineApp());
}

/// App root: theme + sign-in gate.
///
/// A stored session is not read at startup in Phase A — sign-in is explicit.
/// After sign-in the user lands on the (placeholder) tasks screen until
/// Task 5 builds the real one.
class RoutineApp extends StatefulWidget {
  const RoutineApp({super.key});

  @override
  State<RoutineApp> createState() => _RoutineAppState();
}

class _RoutineAppState extends State<RoutineApp> {
  late final ApiClient _apiClient;
  bool _signedIn = false;

  @override
  void initState() {
    super.initState();
    _apiClient = ApiClient(
      // Override for other worker hosts:
      // flutter run --dart-define=API_BASE_URL=http://192.168.1.10:8787
      baseUrl: const String.fromEnvironment(
        'API_BASE_URL',
        defaultValue: 'http://localhost:8787',
      ),
      http: http.Client(),
      store: SessionStore(),
    );
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Routine Creator',
      debugShowCheckedModeBanner: false,
      theme: buildAppTheme(),
      home: _signedIn
          ? const _TasksPlaceholder()
          : LoginScreen(
              signInWithGoogle: _apiClient.signInWithGoogle,
              onSignedIn: () => setState(() => _signedIn = true),
            ),
    );
  }
}

/// Stand-in empty tasks screen (the brief allows a placeholder here; the real
/// list/editor arrives with Task 5).
class _TasksPlaceholder extends StatelessWidget {
  const _TasksPlaceholder();

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Tasks')),
      body: Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(
              Icons.checklist_rounded,
              size: 40,
              color: AppColors.mutedForeground,
            ),
            const SizedBox(height: AppSpacing.md),
            const Text('No tasks yet', style: AppTypography.title),
            const SizedBox(height: AppSpacing.xs),
            Text(
              'Add your first task to start building a routine.',
              style: AppTypography.body.copyWith(
                color: AppColors.mutedForeground,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
