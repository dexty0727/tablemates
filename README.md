# Tablemates

Twenty-three games to play with friends through a link.

Advanced, with the app as host, dealer and banker:

| Game | Players | What you do |
| --- | --- | --- |
| Midnight Mafia | 4 to 12 | Secret roles, traitors, clues and votes, told by the app. Best with 6 or more |
| Poker Night | 2 to 8 | Texas hold'em with play chips, never real money |
| Rummy | 2 to 6 | 13-card Indian rummy to 101 points |
| World Tycoon | 2 to 6 | Buy cities, collect rent, build and trade |
| Last Card | 2 to 8 | Match colour or number and empty your hand first |
| Sushi Parade | 2 to 5 | Pick a dish, pass the hand, collect sets |
| Hero Clash | 2 to 6 | Trump cards with 36 original superheroes |

Board game café, original versions with their own names, art, maps and word lists:

| Game | Players | What you do |
| --- | --- | --- |
| Hex Harbour | 2 to 4 | Settle an island, collect goods, trade and build |
| Rail Lines | 2 to 4 | Collect cards, claim train routes, finish secret tickets |
| Word Spies | 4 to 8 | Two teams guess words from one-word clues |
| Gem Traders | 2 to 4 | Collect gems and buy cards that make later cards cheaper |
| Tile Mosaic | 2 to 4 | Pick tiles and fill a patterned wall |
| Walled Towns | 2 to 5 | Lay tiles to build towns, roads and abbeys |
| Corner Blocks | 2 to 4 | Fit your pieces so they touch only at the corners |
| Palace Letters | 2 to 4 | Bluff and guess with a hand of one card |

Classics: Chess, Checkers, Ludo, Snakes and Ladders, Four in a Row, Reversi, Dots and Boxes, and Sea
Battle.

Games with secret hands (all the Advanced games except World Tycoon, and Hex Harbour, Rail Lines, Word
Spies, Palace Letters and Sea Battle) need a phone each. The rest can also be played by passing one phone around.

## Install

Download the [app](https://dexty0727.github.io/tablemates/tablemates.apk) on an Android phone
(Android 8 or newer) and open it. Android asks once to
allow installing from that source.

## How online play works

- Creating a table makes a 10-character code. The link contains that code.
- Phones exchange moves through two free public message relays (EMQX and HiveMQ). Everything is
  encrypted with a key made from the code, so the relays cannot read names or moves.
- There is no host. Every phone checks each move against the rules and keeps the newest valid copy
  of the game, so anyone can close the app and come back later.
- The relays drop a table after a week without moves. Phones that played keep their own copy.

Limits worth knowing:

- The relays are free services with no uptime promise. If both are down, online play stops until one
  returns. To use your own MQTT-over-WebSocket server, change `RELAYS` in `web/js/net.js` and the
  `connect-src` line in `web/index.html`.
- Anyone holding the link can join or watch, so treat it like an invitation.
- Dice and shuffles come from a seed all phones share. The screen hides other players' cards, but a
  technical friend could work out hands, secret roles and future rolls.
- Everyone at a table needs a version that has the game. The web version is always the newest.
- The host's voice in Midnight Mafia uses the phone's own text-to-speech, and is off until someone
  turns it on.
- No notifications while the app is closed.

## Web links

The web version is at https://dexty0727.github.io/tablemates/ and invites point there, so friends
can play in any browser, including on iPhones, or open the same table in the app.

The site is the `gh-pages` branch: the contents of `web/` plus the APK as `tablemates.apk`. To host
it somewhere else, change `INVITE_BASE` in `web/js/config.js` and rebuild the app.

## Develop

    npm test              # rules and sync tests (set LIVE=1 to include the real relays)
    npm run web           # play in a browser at http://localhost:5177

    cd android
    ./gradlew assembleRelease

Building needs Android Studio's SDK (path in `android/local.properties`) and Java 17 or newer. If
Windows complains about long paths, add `-PbuildRoot=C:/tb`.

Without `android/keystore.properties` the release build is signed with this computer's debug key.
That is fine for sharing the file directly. For Google Play, create your own key and that file with
`storeFile`, `storePassword`, `keyAlias` and `keyPassword`. Keep the same key for every update.

The font is Gabarito (SIL Open Font License, `web/fonts/LICENSE.txt`).
