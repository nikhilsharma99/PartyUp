import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:partyup/main.dart';

void main() {
  testWidgets('starts signed out', (tester) async {
    await tester.pumpWidget(const MaterialApp(home: Lobby()));
    expect(find.text('Demo login'), findsOneWidget);
    expect(find.text('Players'), findsNothing);
  });
}
