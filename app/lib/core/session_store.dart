import 'package:shared_preferences/shared_preferences.dart';

/// Persists the session token issued by `POST /api/auth/session`.
///
/// Backed by `shared_preferences`, so the token survives page reloads on web
/// and app restarts on mobile.
class SessionStore {
  static const _sessionKey = 'session_token';

  /// Returns the stored session token, or null when signed out.
  Future<String?> read() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getString(_sessionKey);
  }

  /// Stores the session token, replacing any previous one.
  Future<void> write(String token) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_sessionKey, token);
  }

  /// Removes the stored session token (sign-out, or after a 401).
  Future<void> clear() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_sessionKey);
  }
}
