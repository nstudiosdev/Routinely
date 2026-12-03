import 'dart:convert';

import 'package:google_sign_in/google_sign_in.dart';
import 'package:http/http.dart' as http;

import 'session_store.dart';

// Errors -----------------------------------------------------------------------

/// The server rejected the stored session (HTTP 401). The session has been
/// cleared; the user must sign in again.
class SessionExpiredException implements Exception {
  const SessionExpiredException();

  @override
  String toString() => 'SessionExpiredException';
}

/// The user dismissed the Google sign-in flow; not an error.
class SignInCancelledException implements Exception {
  const SignInCancelledException();

  @override
  String toString() => 'SignInCancelledException';
}

/// The server answered with a non-2xx status other than 401.
class ApiException implements Exception {
  const ApiException({required this.statusCode, required this.message});

  final int statusCode;
  final String message;

  @override
  String toString() => 'ApiException($statusCode): $message';
}

// Google ID token flow ----------------------------------------------------------

/// Obtains a Google ID token from the `google_sign_in` plugin.
///
/// Injectable via the `idTokenFlow` parameter of [ApiClient] so tests never
/// touch the plugin's platform channels.
typedef IdTokenFlow = Future<String?> Function();

bool _googleSignInInitialized = false;

Future<String?> _pluginIdTokenFlow() async {
  final signIn = GoogleSignIn.instance;
  // initialize() must be called exactly once before authenticate().
  if (!_googleSignInInitialized) {
    await signIn.initialize();
    _googleSignInInitialized = true;
  }
  try {
    final account = await signIn.authenticate();
    return account.authentication.idToken;
  } on GoogleSignInException catch (error) {
    // The user dismissed the sign-in UI — surface it as a quiet cancellation,
    // not a failure.
    if (error.code == GoogleSignInExceptionCode.canceled) {
      throw const SignInCancelledException();
    }
    rethrow;
  }
}

// ApiClient --------------------------------------------------------------------

/// Thin REST client for the routine worker.
///
/// Every request attaches `Authorization: Bearer <session>` when a session is
/// stored; a 401 clears the stored session and throws
/// [SessionExpiredException] so callers can bounce the user back to sign-in.
class ApiClient {
  ApiClient({
    required this.baseUrl,
    required http.Client http,
    required this.store,
    IdTokenFlow? idTokenFlow,
  }) : httpClient = http,
       _idTokenFlow = idTokenFlow ?? _pluginIdTokenFlow;

  /// Base URL of the worker, e.g. `http://localhost:8787`.
  final String baseUrl;

  /// The HTTP client (constructor parameter `http`).
  final http.Client httpClient;
  final SessionStore store;
  final IdTokenFlow _idTokenFlow;

  /// Signs in with Google and exchanges the resulting ID token for a session
  /// token, which is persisted in [store].
  ///
  /// Throws [SignInCancelledException] when the user dismisses the Google
  /// flow, [SessionExpiredException] when the worker rejects the ID token.
  Future<void> signInWithGoogle() async {
    final idToken = await _idTokenFlow();
    if (idToken == null) throw const SignInCancelledException();

    final response = await request<Map<String, dynamic>>(
      'POST',
      '/api/auth/session',
      body: {'id_token': idToken},
    );

    final sessionToken = response['session_token'];
    if (sessionToken is! String) {
      throw const FormatException('response missing session_token');
    }
    await store.write(sessionToken);
  }

  /// Sends a JSON request to `$baseUrl$path` and decodes the JSON response as
  /// [T].
  ///
  /// On 401 the stored session is cleared and [SessionExpiredException] is
  /// thrown; other non-2xx responses throw [ApiException].
  Future<T> request<T>(String method, String path, {Object? body}) async {
    final token = await store.read();

    final httpRequest = http.Request(method, Uri.parse('$baseUrl$path'));
    httpRequest.headers['Content-Type'] = 'application/json';
    if (token != null) httpRequest.headers['Authorization'] = 'Bearer $token';
    if (body != null) httpRequest.body = jsonEncode(body);

    final streamed = await httpClient.send(httpRequest);
    final response = await http.Response.fromStream(streamed);

    if (response.statusCode == 401) {
      await store.clear();
      throw const SessionExpiredException();
    }
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw ApiException(
        statusCode: response.statusCode,
        message: response.body,
      );
    }
    // 204 No Content (e.g. DELETE) carries no body — decode nothing.
    if (response.body.isEmpty) return null as T;
    return jsonDecode(response.body) as T;
  }
}
