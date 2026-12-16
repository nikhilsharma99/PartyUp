import 'dart:convert';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:partyup/main.dart';

void main() {
  for (final width in [360.0, 820.0, 1440.0]) {
    testWidgets('browse, join, leave and inspect profiles at $width',
        (tester) async {
      tester.view.physicalSize = Size(width, 900);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      final player = {
        'id': '1',
        'name': 'Luna',
        'region': 'Europe',
        'platform': 'PC',
        'style': 'Casual',
        'online': true,
        'games': {'Valorant': 'Gold'},
        'languages': ['English'],
        'mic': true,
        'bio': 'Weekend queues',
        'score': 85,
        'reasons': ['Same rank']
      };
      final members = ['1'];
      final client = MockClient((req) async {
        String action = req.url.pathSegments.last;
        if (action == 'demo') return http.Response('{"token":"abc"}', 200);
        expect(req.headers['Authorization'], 'Bearer abc');
        if (action == 'join') members.add('0');
        if (action == 'leave') members.remove('0');
        return http.Response(
            jsonEncode({
              'me': {...player, 'name': 'Nova', 'id': '0', 'score': null},
              'players': [player],
              'parties': [
                {
                  'id': 'p',
                  'host': '1',
                  'members': members,
                  'game': 'Valorant',
                  'rank': 'Gold',
                  'platform': 'PC',
                  'region': 'Europe',
                  'language': 'English',
                  'capacity': 2,
                  'expires': DateTime.now().millisecondsSinceEpoch + 60000
                }
              ]
            }),
            200);
      });
      await tester.pumpWidget(MaterialApp(home: Lobby(client: client)));
      Future<void> tap(String label) async {
        await tester.tap(find.text(label));
        await tester.pumpAndSettle();
      }

      await tap('Demo login');
      expect(find.text('85%'), findsOneWidget);
      await tap('Parties');
      await tap('Join');
      expect(members.length, 2);
      await tap('Leave');
      expect(members.length, 1);
      await tap('Players');
      await tap('Luna');
      expect(find.text('Weekend queues'), findsOneWidget);
      expect(tester.takeException(), isNull);
    });
  }
}
