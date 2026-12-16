import 'dart:convert';
import 'package:flutter/semantics.dart';
import 'package:material_ui/material_ui.dart';
import 'package:http/http.dart' as http;

import 'package:flutter/foundation.dart';

const configured = String.fromEnvironment('API');
final base = configured.isNotEmpty
    ? configured
    : kIsWeb
        ? '${Uri.base.origin}/api'
        : 'http://127.0.0.1:3000/api';
typedef Json = Map<String, dynamic>;

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  SemanticsBinding.instance.ensureSemantics();
  runApp(MaterialApp(
    theme: ThemeData(
        colorSchemeSeed: const Color(0xff92dbff), brightness: Brightness.dark),
    home: const Lobby(),
  ));
}

class Lobby extends StatefulWidget {
  final http.Client? client;
  const Lobby({super.key, this.client});
  @override
  State<Lobby> createState() => _LobbyState();
}

class _LobbyState extends State<Lobby> {
  late final client = widget.client ?? http.Client();
  @override
  void dispose() {
    if (widget.client == null) client.close();
    super.dispose();
  }

  String token = '';
  Json? data;
  bool busy = false;
  int tab = 0;

  Future<Json> request(String action, [Json? body]) async {
    final url = Uri.parse('$base/$action');
    final headers = {
      'Authorization': 'Bearer $token',
      'Content-Type': 'application/json'
    };
    final response = await (body == null
            ? client.get(url, headers: headers)
            : client.post(url, headers: headers, body: jsonEncode(body)))
        .timeout(const Duration(seconds: 15));
    final result = jsonDecode(response.body) as Json;
    if (response.statusCode == 401) {
      token = '';
      data = null;
      tab = 0;
    }
    if (response.statusCode != 200) throw Exception(result['error']);
    return result;
  }

  Future<void> sync([String action = 'dashboard', String? id]) async {
    if (busy) return;
    setState(() => busy = true);
    try {
      if (token.isEmpty) token = (await request('demo', {}))['token'];
      data = await request(action, id == null ? null : {'id': id});
    } catch (e) {
      if (mounted)
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(
            content: Text(e is http.ClientException
                ? 'Connection lost. Refresh to retry.'
                : e.toString().replaceFirst('Exception: ', ''))));
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  static const ice = Color(0xff92dbff);
  static const panel = Color(0xff1a1d21);
  static const muted = Color(0xffb7c1cc);
  static const games = [
    'Valorant',
    'Counter-Strike 2',
    'Rocket League',
    'EA FC',
    'Fortnite',
    'League of Legends'
  ];
  Widget tileArt(String file, double size, {bool circle = false}) => ClipRRect(
      borderRadius: BorderRadius.circular(circle ? size : 8),
      child: Image.asset('art/$file.webp',
          width: size,
          height: size,
          fit: BoxFit.cover,
          excludeFromSemantics: true));
  Widget heading(String text) => Padding(
      padding: const EdgeInsets.fromLTRB(4, 20, 4, 12),
      child: Text(text,
          style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w600)));
  Widget score(Json u) {
    final List r = u['reasons'] ?? [];
    final parts = [
      games.any((g) => r.any((s) => s.split(', ').contains(g))) ? 30 : 0,
      r.contains('Same rank')
          ? 25
          : r.contains('Adjacent rank')
              ? 15
              : 0,
      r.contains(u['region']) ? 20 : 0,
      r.contains('Language') ? 15 : 0,
      r.contains(u['style']) ? 10 : 0
    ];
    const weights = [30, 25, 20, 15, 10];
    return Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [
          Text("${u['score']}%",
              style: const TextStyle(
                  fontWeight: FontWeight.w600, color: ice, fontSize: 16)),
          const SizedBox(height: 6),
          ExcludeSemantics(
              child: SizedBox(
                  width: 72,
                  child: Row(children: [
                    for (int i = 0; i < 5; i++)
                      Expanded(
                          flex: weights[i],
                          child: Padding(
                              padding: const EdgeInsets.only(right: 2),
                              child: LinearProgressIndicator(
                                  minHeight: 4,
                                  value: parts[i] / weights[i],
                                  color: ice,
                                  backgroundColor: Colors.white24)))
                  ])))
        ]);
  }

  Widget profile(Json u) {
    final prefs = u['games'] as Map;
    final id = u['id'].toString();
    final n = int.tryParse(id) ??
        int.tryParse(id.substring(1, id.length.clamp(1, 7)), radix: 16) ??
        0;
    return Container(
        margin: const EdgeInsets.only(bottom: 8),
        decoration: BoxDecoration(
            color: panel, borderRadius: BorderRadius.circular(12)),
        child: ExpansionTile(
            tilePadding:
                const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
            shape: const Border(),
            collapsedShape: const Border(),
            leading: tileArt('a${n % 25}', 48, circle: true),
            title: Text(u['name'],
                style: const TextStyle(fontWeight: FontWeight.w600)),
            subtitle: Text(
                [
                  "${u['online'] ? 'Online' : 'Offline'} · ${u['region']}",
                  if (prefs.isNotEmpty)
                    "${prefs.keys.first} · ${prefs.values.first}"
                ].join('\n'),
                style: const TextStyle(color: muted, fontSize: 13)),
            trailing: u['score'] == null ? const Text('You') : score(u),
            children: [
              ListTile(
                  title: Text(u['bio']),
                  subtitle: Text([
                    ...prefs.entries.map((e) => '${e.key} · ${e.value}'),
                    [u['platform'], u['style'], u['mic'] ? 'Mic' : 'No mic']
                        .join(' · '),
                    u['languages'].join(', '),
                    if (u['reasons'] != null) u['reasons'].join(' · ')
                  ].join('\n')))
            ]));
  }

  Widget party(Json p, String id) {
    final members = p['members'] as List;
    final joined = members.contains(id);
    final full = members.length >= p['capacity'];
    final g = games.indexOf(p['game']);
    return Container(
        padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 12),
        decoration: const BoxDecoration(
            color: panel,
            border: Border(bottom: BorderSide(color: Colors.white12))),
        child: Row(children: [
          tileArt('g${g < 0 ? 0 : g}', 48),
          const SizedBox(width: 12),
          Expanded(
              child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                Text(p['game'],
                    style: const TextStyle(
                        fontSize: 16, fontWeight: FontWeight.w600)),
                Text("${p['rank']} · ${p['region']} · ${p['language']}",
                    style: const TextStyle(color: muted, fontSize: 13)),
                Text(
                    [
                      "${members.length}/${p['capacity']}",
                      p['platform'],
                      if (p['style'] != null) p['style'],
                      if (p['mic'] == true) 'Mic'
                    ].join(' · '),
                    style: const TextStyle(color: muted, fontSize: 13))
              ])),
          p['host'] == id
              ? const Text('Hosting')
              : TextButton(
                  style: TextButton.styleFrom(
                      foregroundColor: ice,
                      backgroundColor: const Color(0xff24323c),
                      shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(8))),
                  onPressed: busy || (!joined && full)
                      ? null
                      : () => sync(joined ? 'leave' : 'join', p['id']),
                  child: Text(joined
                      ? 'Leave'
                      : full
                          ? 'Full'
                          : 'Join'))
        ]));
  }

  @override
  Widget build(BuildContext context) {
    final d = data;
    final parties = (d?['parties'] as List? ?? [])
        .where((p) => p['expires'] > DateTime.now().millisecondsSinceEpoch);
    final players = d?['players'] as List? ?? [];
    final matches = [
      heading(tab == 0 ? 'Top matches' : 'Players'),
      if (tab == 2) profile(d!['me']),
      for (final u in players.take(tab == 0 ? 3 : players.length)) profile(u)
    ];
    final rooms = [
      heading('Live parties · ${parties.length}'),
      if (parties.isEmpty) const Text('No live parties. Refresh to try again.'),
      for (final p in parties.take(tab == 0 ? 5 : parties.length))
        party(p, d!['me']['id'])
    ];
    return Scaffold(
        backgroundColor: const Color(0xff101214),
        appBar: AppBar(
            backgroundColor: const Color(0xff15171a),
            leading: const Icon(Icons.keyboard_double_arrow_up,
                color: ice, size: 36),
            titleSpacing: 0,
            title: const Text('PartyUp',
                style: TextStyle(fontWeight: FontWeight.w600)),
            actions: [
              if (d != null)
                IconButton(
                    tooltip: 'Refresh',
                    onPressed: busy ? null : () => sync(),
                    icon: const Icon(Icons.refresh))
            ]),
        body: d == null
            ? Center(
                child: SingleChildScrollView(
                    child: Column(mainAxisSize: MainAxisSize.min, children: [
                Row(mainAxisAlignment: MainAxisAlignment.center, children: [
                  for (final n in [4, 2, 6])
                    Padding(
                        padding: const EdgeInsets.all(3),
                        child: tileArt('a$n', 84))
                ]),
                heading('Find your squad'),
                busy
                    ? const CircularProgressIndicator()
                    : FilledButton(
                        style: FilledButton.styleFrom(
                            backgroundColor: ice,
                            foregroundColor: Colors.black,
                            minimumSize: const Size(264, 48),
                            shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(8))),
                        onPressed: () => sync(),
                        child: const Text('Demo login'))
              ])))
            : LayoutBuilder(builder: (context, c) {
                final wide = c.maxWidth >= 800 && tab == 0;
                return Center(
                    child: ConstrainedBox(
                        constraints:
                            BoxConstraints(maxWidth: wide ? 1220 : 760),
                        child: ListView(
                            key: ValueKey(tab),
                            padding: const EdgeInsets.fromLTRB(16, 0, 16, 24),
                            children: [
                              if (busy) const LinearProgressIndicator(),
                              if (wide)
                                Row(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      Expanded(
                                          child: Column(
                                              crossAxisAlignment:
                                                  CrossAxisAlignment.stretch,
                                              children: matches)),
                                      const SizedBox(width: 24),
                                      Expanded(
                                          child: Column(
                                              crossAxisAlignment:
                                                  CrossAxisAlignment.stretch,
                                              children: rooms))
                                    ])
                              else ...[
                                if (tab != 1) ...matches,
                                if (tab != 2) ...rooms
                              ]
                            ])));
              }),
        bottomNavigationBar: d == null
            ? null
            : NavigationBar(
                height: 68,
                backgroundColor: panel,
                indicatorColor: const Color(0xff294456),
                selectedIndex: tab,
                onDestinationSelected: (i) => setState(() => tab = i),
                destinations: const [
                    NavigationDestination(
                        icon: Icon(Icons.dashboard_outlined), label: 'Home'),
                    NavigationDestination(
                        icon: Icon(Icons.explore_outlined), label: 'Parties'),
                    NavigationDestination(
                        icon: Icon(Icons.people_outline), label: 'Players')
                  ]));
  }
}
