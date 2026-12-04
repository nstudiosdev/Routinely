import 'package:http/http.dart' as http;
import 'package:material_ui/material_ui.dart';

import 'core/api_client.dart';
import 'core/session_store.dart';
import 'core/theme.dart';
import 'data/routine_repository.dart';
import 'data/task_repository.dart';
import 'features/auth/login_screen.dart';
import 'features/routine/routine_review_screen.dart';
import 'features/settings/settings_screen.dart';
import 'features/tasks/tasks_screen.dart';

void main() {
  runApp(const RoutineApp());
}

/// App root: theme, sign-in gate, and the navigation shell.
///
/// Sign-in (Task 4) lands on the tasks screen (Task 5); its app-bar entries
/// open the routine review and settings (Task 11) on top of the shell. A
/// stored session is not read at startup in Phase A — sign-in is explicit.
class RoutineApp extends StatefulWidget {
  const RoutineApp({super.key});

  @override
  State<RoutineApp> createState() => _RoutineAppState();
}

class _RoutineAppState extends State<RoutineApp> {
  late final ApiClient _apiClient;
  late final TaskRepository _taskRepository;
  late final RoutineRepository _routineRepository;
  late final SettingsRepository _settingsRepository;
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
    _taskRepository = TaskRepository(api: _apiClient);
    _routineRepository = RoutineRepository(api: _apiClient);
    _settingsRepository = SettingsRepository(api: _apiClient);
  }

  /// Back to the sign-in gate from anywhere in the shell (session expiry):
  /// pops every pushed route first so no signed-in surface stays on top of
  /// the login screen.
  void _returnToSignIn() {
    Navigator.of(context).popUntil((route) => route.isFirst);
    setState(() => _signedIn = false);
  }

  void _openRoutine() {
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (context) => RoutineReviewScreen(
          routineRepository: _routineRepository,
          taskRepository: _taskRepository,
          settingsRepository: _settingsRepository,
          onSessionExpired: _returnToSignIn,
        ),
      ),
    );
  }

  void _openSettings() {
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (context) => SettingsScreen(
          repository: _settingsRepository,
          onSessionExpired: _returnToSignIn,
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Routine Creator',
      debugShowCheckedModeBanner: false,
      theme: buildAppTheme(),
      home: _signedIn
          ? TasksScreen(
              repository: _taskRepository,
              onSessionExpired: _returnToSignIn,
              onOpenRoutine: _openRoutine,
              onOpenSettings: _openSettings,
            )
          : LoginScreen(
              signInWithGoogle: _apiClient.signInWithGoogle,
              onSignedIn: () => setState(() => _signedIn = true),
            ),
    );
  }
}
