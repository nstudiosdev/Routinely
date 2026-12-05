import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:google_sign_in/google_sign_in.dart';
import 'package:google_sign_in_platform_interface/google_sign_in_platform_interface.dart';

import 'package:app/core/api_client.dart';

/// Stands in for `google_sign_in_web`: `attemptLightweightAuthentication()`
/// returns `null` (FedCM mode) and the outcome arrives later on
/// `authenticationEvents`, exactly like the real web plugin.
class _FakeWebPlatform extends GoogleSignInPlatform {
  final StreamController<AuthenticationEvent> events =
      StreamController<AuthenticationEvent>.broadcast();

  /// Invoked synchronously when a lightweight authentication is attempted —
  /// tests use it to emit the event (or error) the flow is waiting for.
  void Function()? onAttemptLightweight;

  int attemptCount = 0;

  @override
  Stream<AuthenticationEvent> get authenticationEvents => events.stream;

  @override
  Future<void> init(InitParameters params) async {}

  @override
  Future<AuthenticationResults?>? attemptLightweightAuthentication(
    AttemptLightweightAuthenticationParameters params,
  ) {
    attemptCount += 1;
    onAttemptLightweight?.call();
    // The web plugin never returns a future: "may never return" per FedCM.
    return null;
  }

  @override
  bool supportsAuthenticate() => false;

  @override
  Future<AuthenticationResults> authenticate(AuthenticateParameters params) {
    throw UnimplementedError();
  }

  @override
  bool authorizationRequiresUserInteraction() => true;

  @override
  Future<ClientAuthorizationTokenData?> clientAuthorizationTokensForScopes(
    ClientAuthorizationTokensForScopesParameters params,
  ) async => null;

  @override
  Future<ServerAuthorizationTokenData?> serverAuthorizationTokensForScopes(
    ServerAuthorizationTokensForScopesParameters params,
  ) async => null;

  @override
  Future<void> signOut(SignOutParams params) async {}

  @override
  Future<void> disconnect(DisconnectParams params) async {}
}

void main() {
  late _FakeWebPlatform platform;

  setUpAll(() async {
    platform = _FakeWebPlatform();
    GoogleSignInPlatform.instance = platform;
    await GoogleSignIn.instance.initialize();
  });

  tearDown(() {
    platform.onAttemptLightweight = null;
  });

  /// The production web flow, wired to the app-facing plugin singleton.
  Future<String?> webFlow({Duration timeout = const Duration(seconds: 5)}) {
    return webIdTokenFlow(
      events: GoogleSignIn.instance.authenticationEvents,
      trigger: () async {
        await GoogleSignIn.instance.attemptLightweightAuthentication();
      },
      timeout: timeout,
    );
  }

  test('returns the id token carried by the sign-in event', () async {
    platform.onAttemptLightweight = () {
      platform.events.add(
        const AuthenticationEventSignIn(
          user: GoogleSignInUserData(id: 'user-1', email: 'user@example.com'),
          authenticationTokens: AuthenticationTokenData(
            idToken: 'web-id-token',
          ),
        ),
      );
    };

    final token = await webFlow();

    expect(token, 'web-id-token');
    expect(platform.attemptCount, 1);
  });

  test('a canceled stream error surfaces as SignInCancelledException', () async {
    platform.onAttemptLightweight = () {
      platform.events.add(
        const AuthenticationEventException(
          GoogleSignInException(code: GoogleSignInExceptionCode.canceled),
        ),
      );
    };

    await expectLater(webFlow(), throwsA(isA<SignInCancelledException>()));
  });

  test('an interrupted stream error surfaces as SignInCancelledException',
      () async {
    platform.onAttemptLightweight = () {
      platform.events.add(
        const AuthenticationEventException(
          GoogleSignInException(code: GoogleSignInExceptionCode.interrupted),
        ),
      );
    };

    await expectLater(webFlow(), throwsA(isA<SignInCancelledException>()));
  });

  test('other GoogleSignInException errors are rethrown unchanged', () async {
    platform.onAttemptLightweight = () {
      platform.events.add(
        const AuthenticationEventException(
          GoogleSignInException(
            code: GoogleSignInExceptionCode.unknownError,
            description: 'client failed to initialize',
          ),
        ),
      );
    };

    await expectLater(
      webFlow(),
      throwsA(
        isA<GoogleSignInException>().having(
          (error) => error.code,
          'code',
          GoogleSignInExceptionCode.unknownError,
        ),
      ),
    );
  });

  test('throws uiUnavailable when no event arrives before the timeout',
      () async {
    final events = StreamController<GoogleSignInAuthenticationEvent>.broadcast();
    addTearDown(events.close);

    await expectLater(
      webIdTokenFlow(
        events: events.stream,
        trigger: () async {},
        timeout: const Duration(milliseconds: 100),
      ),
      throwsA(
        isA<GoogleSignInException>()
            .having(
              (error) => error.code,
              'code',
              GoogleSignInExceptionCode.uiUnavailable,
            )
            .having((error) => error.description, 'description', contains('origin')),
      ),
    );
  });

  test('subscribes to the event stream before triggering the prompt',
      () async {
    // The stream is broadcast: an event emitted before the listener exists is
    // lost. Record the order so a trigger-first implementation fails here
    // instead of hanging.
    final order = <String>[];
    final events = StreamController<GoogleSignInAuthenticationEvent>.broadcast(
      sync: true,
      onListen: () => order.add('subscribed'),
    );
    addTearDown(events.close);

    await expectLater(
      webIdTokenFlow(
        events: events.stream,
        trigger: () async {
          order.add('triggered');
        },
        timeout: const Duration(milliseconds: 100),
      ),
      throwsA(isA<GoogleSignInException>()),
    );

    expect(order, ['subscribed', 'triggered']);
  });
}
