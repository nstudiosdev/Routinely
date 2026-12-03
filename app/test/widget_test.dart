import 'package:flutter_test/flutter_test.dart';

import 'package:app/main.dart';

void main() {
  testWidgets('app boots to the sign-in screen', (WidgetTester tester) async {
    await tester.pumpWidget(const RoutineApp());

    expect(find.text('Routine Creator'), findsOneWidget);
    expect(find.text('Continue with Google'), findsOneWidget);
  });
}
