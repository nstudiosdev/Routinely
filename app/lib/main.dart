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
  const RoutineApp({super.key, this.apiClient});

  /// Test seam: production builds its own client from `API_BASE_URL`; widget
  /// tests inject a scripted one to drive the REAL shell (sign-in →
  /// tasks → pushed surfaces) without touching the network or the Google
  /// plugin channel.
  final ApiClient? apiClient;

  @override
  State<RoutineApp> createState() => _RoutineAppState();
}

class _RoutineAppState extends State<RoutineApp> {
  late final ApiClient _apiClient;
  late final TaskRepository _taskRepository;
  late final RoutineRepository _routineRepository;
  late final SettingsRepository _settingsRepository;
  bool _signedIn = false;

  /// The Navigator built by this state's [MaterialApp], resolved through the
  /// key at call time. NEVER `Navigator.of(context)` from here: this State's
  /// element sits ABOVE the MaterialApp/Navigator in the tree, and
  /// `Navigator.of` only walks ancestors — it would throw "Navigator
  /// operation requested with a context that does not include a Navigator".
  /// (Task 11 review Critical; `builder`-below-Navigator was rejected
  /// because it requires stashing a BuildContext in a field — stale-context
  /// risk — where the key is owned by this same State.)
  final GlobalKey<NavigatorState> _navigatorKey = GlobalKey<NavigatorState>();

  @override
  void initState() {
    super.initState();
    _apiClient = widget.apiClient ??
        ApiClient(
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
    _navigatorKey.currentState?.popUntil((route) => route.isFirst);
    setState(() => _signedIn = false);
  }

  void _openRoutine() {
    _navigatorKey.currentState?.push(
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
    _navigatorKey.currentState?.push(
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
      navigatorKey: _navigatorKey,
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
