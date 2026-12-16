# PartyUp lobby design

PartyUp helps players compare teammates before joining a session. The lobby borrows the compact hierarchy of a pre-match roster. The two upward chevrons repeat the idea of moving into a team. Graphite surfaces separate the shell from illustrated content. Ice blue marks selection, the primary action and compatibility.

## Design review

The 390 × 844 phone dashboard puts the first recommendation in the initial viewport, followed by open sessions. Desktop shows three portraits with games and tier information. Narrow screens use a horizontal strip with a visible edge of the next player. The Players view searches names, games, languages, regions and playstyles. Player detail shows the actual matching factors and the player's current parties.

The score display divides the width into 30, 25, 20, 15 and 10 point segments. Rank similarity can partially fill the second segment. The number remains visible without color. The backend still determines the score and sort order. Playstyle and availability come from profile preferences. Preferred roles are absent from this schema. A percentage measures overlap, not a prediction of success.

Party finder uses a list for comparing platform, rank, capacity, language, microphone requirement and remaining time. Active filters can be removed separately. The phone creation dialog uses two columns with an accessible publish action. A second review removed overlap from the profile save action, added a mobile brand mark, made the bio multiline and removed redundant progress announcements in Flutter.

## Implementation and verification

- Web uses a 4 px spacing scale, existing Lucide icons, system UI type, restrained surface transitions and a reduced-motion mode.
- Flutter uses the same art, neutral surfaces and segmented score. The home screen switches to two panes at 800 logical pixels. Select a player to expand the match information.
- The Chrome tests exercise keyboard opening, Escape dismissal, search, fit within the viewport, score segments, responsive creation controls and simulated network failure. The Flutter tests use semantic controls for login, navigation, joining and leaving.

## Art sources

The 25 portraits and six scenes were generated for this project with OpenAI image generation. Two original sprite sheets were sliced into local WebP assets. No official game screenshots, publisher logos, character assets or scraped player photos were supplied. Game names identify supported titles. Artwork is illustrative and does not imply publisher endorsement. No exclusive rights or formal trademark clearance are claimed.

The portrait brief specified a 5 × 5 sheet of distinct illustrated adult gamers, robots and animals, centered for round crops in bold graphic light. The 3 × 2 game sheet requested scarlet rooftops, a sandstone alley, an aerial car arena, a stadium, a balloon over an island and a mountain citadel.

Design review used [Unslop by Damir Sokolovsky](https://github.com/heydamir/unslop), [@heydamir](https://x.com/heydamir), under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The review was adapted to PartyUp's existing workflow and data.
