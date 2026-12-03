import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:app/core/api_client.dart';
import 'package:app/features/auth/login_screen.dart';

void main() {
  Future<void> pumpLogin(
    WidgetTester tester, {
    required Future<void> Function() signInWithGoogle,
    VoidCallback? onSignedIn,
  }) async {
    await tester.pumpWidget(
      MaterialApp(
        home: LoginScreen(
          signInWithGoogle: signInWithGoogle,
          onSignedIn: onSignedIn,
        ),
      ),
    );
  }

  testWidgets('renders the brand header and the Google sign-in button',
      (WidgetTester tester) async {
    await pumpLogin(tester, signInWithGoogle: () async {});

    expect(find.text('Routine Creator'), findsOneWidget);
    expect(find.text('Sign in'), findsOneWidget);
    expect(find.text('Continue with Google'), findsOneWidget);
  });

  testWidgets(
      'tapping the button calls signInWithGoogle, shows loading, then signed in',
      (WidgetTester tester) async {
    var called = false;
    var signedIn = false;
    final pending = Completer<void>();

    await pumpLogin(
      tester,
      signInWithGoogle: () {
        called = true;
        return pending.future;
      },
      onSignedIn: () => signedIn = true,
    );

    await tester.tap(find.text('Continue with Google'));
    await tester.pump();

    expect(called, isTrue);
    // Loading state: label swapped for a spinner, interaction disabled.
    expect(find.byType(CircularProgressIndicator), findsOneWidget);
    expect(find.text('Continue with Google'), findsNothing);

    pending.complete();
    await tester.pumpAndSettle();

    expect(signedIn, isTrue);
    expect(find.byType(CircularProgressIndicator), findsNothing);
  });

  testWidgets('renders the error state on SessionExpiredException',
      (WidgetTester tester) async {
    var attempts = 0;
    await pumpLogin(
      tester,
      signInWithGoogle: () async {
        attempts += 1;
        throw const SessionExpiredException();
      },
    );

    await tester.tap(find.text('Continue with Google'));
    await tester.pumpAndSettle();

    expect(attempts, 1);
    expect(
      find.text('Your session has expired. Sign in again to continue.'),
      findsOneWidget,
    );
    // The button returns as the recovery path.
    expect(find.text('Continue with Google'), findsOneWidget);
  });

  testWidgets('a cancelled sign-in returns to idle without an error',
      (WidgetTester tester) async {
    await pumpLogin(
      tester,
      signInWithGoogle: () async => throw const SignInCancelledException(),
    );

    await tester.tap(find.text('Continue with Google'));
    await tester.pumpAndSettle();

    expect(find.text('Continue with Google'), findsOneWidget);
    expect(find.byType(CircularProgressIndicator), findsNothing);
    expect(find.textContaining('expired'), findsNothing);
    expect(find.textContaining('failed'), findsNothing);
  });
}
