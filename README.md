<p align="center"><img src="public/sprout.svg" width="72" alt=""></p>
<h1 align="center">Xiangqi Sprout</h1>
<p align="center">Learn Xiangqi (Chinese chess). Read classic game records, practice mating patterns and play the computer or a friend.</p>
<p align="center">
  <a href="https://xiangqi.yahaha.net/"><strong>xiangqi.yahaha.net</strong></a> ·
  English &amp; Simplified Chinese · No account required
</p>
<p align="center">
  <a href="https://xiangqi.yahaha.net/#lesson/x-board">First lesson</a> ·
  <a href="https://xiangqi.yahaha.net/#train">Practice</a> ·
  <a href="https://xiangqi.yahaha.net/#book">Study games</a> ·
  <a href="https://xiangqi.yahaha.net/#play">Play</a> ·
  <a href="https://chess.yahaha.net/">Chess Sprout</a>
</p>

[![English course map in light mode](docs/images/home.png)](https://xiangqi.yahaha.net/)

| Chapters | Lessons | Openings | Mate in one | Mate in two |
| :---: | :---: | :---: | :---: | :---: |
| 9 | 58 | 6 | 12 | 11 |

## How the mate exercises work

The 23 exercises include 20 finishes from the 550-problem edition of *Shi Qing Ya Qu* (《适情雅趣》, [XQF archive](https://github.com/jxsword/qp-corpus)) and three diagrams from [Xiangqi Arena](https://www.xqarena.com/zh-hans/guides/checkmate-patterns). Each classical finish links to the numbered game file. Start with [the horse and cannon](https://xiangqi.yahaha.net/#lesson/x-mate1-horse-cannon), then try [Twin horses](https://xiangqi.yahaha.net/#lesson/x-mate2-twin-horses) against both defenses.

Each lesson links to its source. Open **View original position** on a simplified exercise to see which pieces were omitted. The remaining pieces stay on their original squares. The first hint explains a tactical idea and the second shows a move. After solving a puzzle with several defenses, choose a different reply to practice it directly.

The tests enumerate legal first moves, replies and mating finishes, compare the winning line with the source and check each non-king piece by removing it in turn. New diagrams have separate progress records. Old numbered links still open the corresponding slot.

## Find your next move

- **Learn at your own pace.** Pick any lesson on the course map, search the list or follow a chapter in order. You can skip a lesson and come back later.
- **Practice on the board.** Select a piece, then a legal destination. Ask for a second hint to see the exact move. Shuffle drills or revisit past mistakes.
- **Read the hints.** A gold rim marks the piece to move. Green corners frame the destination, with a gold diamond on an empty intersection. After you select a piece, green dots show other legal moves and red rings show captures.
- **Study a game.** Step through a game or let it play automatically. Pause at a turning point and try to predict the next move. Compare your choice with the recorded move, then play on.

<details>
<summary>See an interactive lesson in dark mode</summary>

![A completed exercise with its explanation](docs/images/lesson.png)

</details>

The interface, lessons and commentary are available in English and Simplified Chinese. The site follows your browser language and system theme on your first visit. Use the palette button to change either. Each browser remembers your language, move notation, theme, sound and board orientation for this site. Your player profile keeps your choice of five board styles and three piece sets.

Piece inscriptions are SVG outlines, optically centered on each disc. The board and all three style previews use the same artwork without loading external fonts. The river reads 楚河漢界 in small seal script.

## Opening decisions and endgame challenges

[Opening decisions](https://xiangqi.yahaha.net/#train/openings) has eight positions to play from both sides. Try [Same Direction Cannons](https://xiangqi.yahaha.net/#train/xo-greed) or defend against a river-crossing chariot. The variations follow [Xiangqi Arena’s Central Cannon guide](https://www.xqarena.com/zh-hans/guides/central-cannon). Look at the last moves, play a reply and step through the consequences. Request a clue, then a destination if you need it. A legal choice outside the examples stays ungraded. Try it against a friend or the computer.

[Endgame challenges](https://xiangqi.yahaha.net/#train/endgames) includes seven starting diagrams. Start with [the lone soldier](https://xiangqi.yahaha.net/#train/xe-soldier). Two practice setups adapt the chariot and cannon principles in [Xiangqi Arena’s endgame guide](https://www.xqarena.com/zh-hans/guides/endgame-basics). Four longer studies begin at the original diagrams of *Shi Qing Ya Qu*, numbers 103, 368, 400 and 267. Black or Red wins by mate or stalemate. Step through a demonstration, or pick a difficulty and start from the diagram. Demonstrations may stop at a key position. Computer replies can vary.

The result counts when you play a computer game from the exact starting position as the specified side. A separate continuation from the same position and side also counts. A completed example, a friend room or a replay alone earns no credit. Open the exercise again to resume the latest unfinished attempt. Earlier successes remain visible. No database migration is needed.

[Progress](https://xiangqi.yahaha.net/#stats) shows six recent items per page, including these exercises. Search by title or chapter, or filter by completion. Each item appears once with its most recent activity time.

## Game library

The annotated games include [The Thirteen-Move Horse Sacrifice](https://zh.wikipedia.org/wiki/%E5%BC%83%E9%A9%AC%E5%8D%81%E4%B8%89%E7%9D%80) from *The Secret in the Orange* and the screen horses defense from [The Plum Blossom Manual](https://wk.100ke.info/wiki/%E6%A2%85%E8%8A%B1%E8%AD%9C). Sprout explains the key moves in each game.

### Try Central Cannon vs. Screen Horses

[Play the guided opening](https://xiangqi.yahaha.net/#lesson/x-center) or copy the [three-turn example in Chinese notation](docs/examples/central-cannon.txt). Open [Study](https://xiangqi.yahaha.net/#book), choose **Import game or position**, paste the moves and select **Add to my library**.

Each side counts files from its own right.

| Turn | Red | Black |
| :---: | --- | --- |
| 1 | Slide the cannon from file 2 to the center on file 5. | Advance the horse from file 8 to file 7. |
| 2 | Advance the horse from file 2 to file 3. | Advance the horse from file 2 to file 3. |
| 3 | Move the chariot from file 1 to file 2. | Move the chariot from file 9 to file 8. |

Pause after Black’s second move. Both horses now guard the central soldier. This formation gives the Screen Horses defense its name.

### Choose a notation

The default follows the interface. Chinese shows **炮二平五 马8进7**. English shows **C2=5 h8+7**. Pick either style in Study, next to the move list, or in Appearance & sound. The choice stays in this browser and applies to lessons, replays and live games. Switch back to **Match interface language** at any time.

The letters are K for general, A for advisor, E for elephant, H for horse, R for chariot, C for cannon and P for soldier. Use `+` to advance, `-` to retreat and `=` to move sideways. See [World Xiangqi Rules, articles 7.4–7.5](https://www.wxf-xiangqi.org/images/wxf-rules/2018_World_XiangQi_Rules_English2018.pdf#page=24). Sprout uses lowercase for Black on screen and in plain text, as [Xiangqi Arena](https://www.xqarena.com/zh-hant/how-to-play) does. Both uppercase and lowercase input work.

### Import an endgame

Open [Study](https://xiangqi.yahaha.net/#book) → **Import game or position**. Paste this [XQBase example](https://www.xqbase.com/protocol/cchess_fen.htm), or choose a file. Click **Add to my library**.

```text
9/9/3k5/9/9/9/4R4/3A5/4K4/8r b - - 0 1
```

Black moves first. Try moving the chariot back one step. **Save line** creates a separate entry so you can revisit the original. A position with no moves opens directly in exploration mode. For a game with moves, pause at any point and choose **Explore here** to try an alternative.

| Input | Example or behavior |
| --- | --- |
| Chinese and WXF | Simplified or traditional Chinese, `C2=5 h8+7` or `C2.5 H8+7`. Turn numbers are optional. |
| [Xiangqi PGN](https://www.xqbase.com/protocol/cchess_pgn.htm) | Include a `[FEN "..."]` header for a nonstandard start. |
| Xiangqi FEN | Ten ranks. Use `w` or `r` for Red, `b` for Black. For a board alone, choose the side to move. H/E and N/B are accepted. |
| ICCS and UCCI | `H2-E2 H9-G7` or `position startpos moves h2e2 h9g7`. For an endgame, use `position fen <FEN> moves i0i1 e1e0`. External coordinates use ranks 0–9. |
| DhtmlXQ | Paste the original `DhtmlXQ_binit` and `DhtmlXQ_movelist` tags, including their closing tags. |
| XQF | Choose a binary file. Versions 10–18 are recognized. Tested with samples of 10, 11, 12, 13, 16 and 18 from [qp-corpus](https://github.com/jxsword/qp-corpus). |

Import one game at a time. Files can be up to 1 MiB, with up to 32,000 characters in text records (UTF-8 or GB18030) and 500 individual moves. Import keeps only the starting position and main line. Variations, annotations and player metadata are omitted. Illegal moves stop the import before it saves anything. The original file stays on your device. Signing in syncs the saved position and moves.

**Export game** previews the full main line as TXT or PGN in either notation. For compatibility with [traditional Xiangqi PGN readers](https://www.xqbase.com/protocol/cchess_move.htm), WXF PGN uses `C2.5 H8+7`. Select **FEN** to copy or download only the position currently shown, including the side to move. Your export choice leaves your display preference unchanged.

### Reading the board

Following the [World Xiangqi Federation board diagrams](https://www.wxf-xiangqi.org/images/wxf-rules/2018_World_Xiangqi_Rules_Chinese_2018.pdf#page=6), each side counts nine files from its own right. With Red below, Black’s labels run from 1 to 9 left to right. Red’s run from nine to one in Chinese numerals. Flipping the board rotates the labels and preserves the notation.

[Try the notation lesson](https://xiangqi.yahaha.net/#lesson/x-read). For a straight advance or retreat by a chariot, cannon, soldier or general, the last numeral gives the distance. Otherwise it identifies the destination file.

Pieces sharing a file use front and rear from the mover’s perspective. Advisors and elephants use the direction of travel. Three stacked soldiers use front, middle and rear. With four or five, or stacks on multiple files, number the stacked soldiers right to left by file, then front to rear. See the [Chinese notation reference](https://www.xqbase.com/protocol/cchess_move.htm).

## Play and save

**Sound.** Selection, moves, captures, checks, hints, undo and results have different sounds. Friend games play the result for your seat, including resignation. Use the speaker button to mute or the palette button to adjust the volume. Each browser remembers its setting. Sounds are synthesized on the device and work offline after the first interaction.

**Play from here.** In the game library, import a position or pause any replay at the move you want. You can also try a few moves on the board first. Choose **Play from here**, pick Red or Black and a difficulty, then select **Start game**. The position determines who moves next. The computer plays first if you take the opposite side. The new game appears in **Play → My games** and keeps the position and move counters. Undo stops at your first turn. Repetition counting starts over. Your original record and study progress stay intact. For a finished position, step back to a playable move.

**Computer.** Choose a side and one of five levels. Starter occasionally plays a random move. Each game saves separately and supports hints, undo, replay and resignation. [elephantops](https://github.com/lucaferranti/elephantops) checks moves. A separate Web Worker runs a heuristic search. The levels are practice settings without Elo ratings. A stalemated player loses. Threefold repetition or 100 consecutive half-moves without a capture end in a draw. Tournament rulings for perpetual checks and chases are outside the current ruleset. Text exports list Red and Black by turn with your player name and the result when known.

**Invite a friend from a position.** Open an imported endgame or pause any game in the library. You can try a variation first. Select **Invite a friend**, choose your side and select **Create room**. Select **Copy invite** and send the link privately to the other player. The side to move comes from the board, so either player may move first. The separate room starts with the selected position and its counters. Earlier moves, annotations and later answers stay private. Repetition counting starts over. You can also create a new invitation while replaying a game. Each player can reopen the saved game in **My games** or export its new line. The original stays unchanged.

**Play a friend.** Start a game in Play. Choose **Copy invite** and send the link privately to your opponent. For a standard game created in Play, the host moves first. The first other player to open the invitation takes the second seat. Games are untimed, without takebacks.

- **Watch.** Use **Copy viewer link** to invite spectators for live viewing and replay, even before the second player arrives. Extra visitors to a full room also watch. Viewers cannot play, resign or claim a seat. Watching adds nothing to My games. Everyone in the room can see both players’ names, avatars, sign-in badges and connection status.
- **Resume.** An offline player keeps their seat. Use **Copy resume link** to send them a link back to the game. They can also return from **My games**. Guests need the original browser and its site data. Sign in there and finish syncing before changing devices. Signing in from the room returns you to the same game. On another device, use the same Yahaha account.
- **Switch devices.** A second tab or device opens in read-only mode while the other is active. Confirm **Take control here** to move control to this device. The previous device can keep watching and replaying.

A Cloudflare Durable Object stores the game, player profiles and room-specific seat proofs. WebSockets reconnect automatically. The room expires 30 days after the last new seat, move or resignation. Watching and reconnecting do not reset that timer. Saved moves remain available in Study.

### One player, automatic sync

New guests get a random avatar, background and matching nickname. Tap your avatar and choose **Edit profile**. Changing the avatar updates the name, for example from **Clever Fox** to **Clever Penguin**. Type your own name to keep it across avatar changes. The dice beside the name choose a new adjective and reconnect the name to your avatar. Background colors are independent. Select **Save** to keep your choices on this device.

After sign-in, choose **Edit profile** to change your name and avatar. Save your changes in [Yahaha Accounts](https://auth.yahaha.net/) and return to either chess tab. The display name and avatar refresh without another sign-in. Your sign-in username stays separate.

| When | What happens |
| --- | --- |
| Before sign-in | Each site keeps one guest profile in this browser. Lessons and games stay on this device. |
| First sign-in | The current guest profile becomes your account save. If you already have a save, the site merges your progress and games automatically. |
| Another device or the other chess site | Sign in with the same Yahaha account to resume. Both sites share one profile, while each displays its own course and game history. |
| Sign-out | The site finishes uploading pending changes and opens a fresh guest profile. On a shared device, also sign out of the other chess site and Yahaha Accounts. |

Only a guest profile you explicitly saved can replace untouched registration defaults on the first chess sign-in. An untouched guest keeps the account's generated profile. Later sign-ins always use the account's name and avatar while guest progress and games still merge.

### What follows you

| Data | Where it lives |
| --- | --- |
| Lessons, training results, study positions and games | One encrypted browser cache per site. Sign in to merge with your shared D1 player. |
| Board colors and piece styles | Local for guests. Shared across both chess sites and devices after sign-in. |
| Language, move notation and appearance | Per site in this browser, read before first paint from localStorage. |
| Sound, mute and orientation | Per site in the encrypted browser snapshot. |

**Automatic merge.** Each device contributes its guest activity at sign-in. An untouched device keeps your cloud settings. A changed record uploads after 650 ms of inactivity. The app checks for changes when opened, refocused or reconnected. If a sync fails, open **My profile** and select **Retry**. Completed lessons survive concurrent edits. Error counts keep the larger value. Different continuations of one game are saved separately.

**Local privacy.** IndexedDB holds an AES-256-GCM snapshot and a non-extractable Web Crypto key scoped to this browser and origin. Each write uses a new random IV. The snapshot includes queued changes. Expired sessions park those changes for the same account only. A storage failure shows a warning without falling back to plaintext. Encryption cannot protect against scripts already running on this origin or a person using an unlocked browser.

Sign in and check that sync finished before clearing site data. Clearing storage removes unsynced guest activity and its local key. Player backup files are no longer supported. Game notation import and export remain available for study.

### Incremental sync

The two Workers share one D1 database. The session determines the owner from the issuer and subject. The account service supplies the current name and portrait over a private binding.

| Table | Contents |
| --- | --- |
| `player_profiles` | One player ID and revision counter per owner |
| `player_settings` | Board and piece styles |
| `lesson_progress` | Position and time per lesson |
| `training_stats` | Error count and completion time per lesson |
| `book_progress` | Reading position and completion per score |
| `games` | One row per game with moves, variant, seat, result and optional starting FEN for either variant |

`GET /api/account` checks the current revision. A first sign-in initializes the player via `POST /api/save`. `GET /api/save?since=42` returns up to 20 records newer than revision 42, ordered by revision. Each page advances the cursor. A move uploads just the changed game, including its move list. `PATCH /api/save` carries up to 20 changed records and 128 KiB per batch. A guarded D1 batch commits all changes and advances the cursor. On a stale revision the app pulls changes, merges and retries. The former 256 KiB whole-save limit is gone.

## Install the app

Open the site online and choose **Install app** when available, or use your browser’s install menu. On iPhone and iPad, choose **Share → Add to Home Screen**.

Once the first download finishes, lessons, puzzles and games against the local Xiangqi engine work offline. Sign-in, cloud sync and friend matches require a connection.

The production build caches only the public app files. Account responses, room data and sign-in redirects stay out of the service worker cache. Close all open app windows and tabs to activate a waiting update. The footer displays the release version from `package.json` alongside the Seven copyright and [Yahaha](https://yahaha.net/) credit.

## Run locally

Use Node.js 24.22+ or 26 and npm. This repository and [its companion](https://github.com/dofy/chess-sprout) build independently. Each carries both rule sets and course sources for shared data validation. `src/variant.ts` selects the site. Test protocol changes in both repositories.

```sh
npm ci
npm test
npm run build
npm run dev
```

Vite serves the UI. To include cloud saves and friend rooms, copy `wrangler.example.json` to `wrangler.json`, supply your own D1 binding, point the private `PROFILES` service binding to the `ChessProfiles` entrypoint of [Yahaha Accounts](https://github.com/dofy/yahaha-accounts) and adjust the Worker name, domains, issuer and callback for your installation.

The Worker also checks each signed-in request through that binding. A Yahaha account ban or password reset revokes existing sessions and pauses cloud sync until the account can sign in again. Guest play and locally saved progress remain available. Deploy the updated Yahaha Accounts Worker before deploying this Worker.

```sh
npx wrangler d1 migrations apply DB --local
npm run check:worker
npm run local
```

<details>
<summary>Cloudflare deployment and sign-in configuration</summary>

Check the target account, routes and shared D1 database. Run `npx wrangler deploy --dry-run`. A maintainer applies outstanding migrations once per shared database with `npx wrangler d1 migrations apply DB --remote`, then runs `npm run deploy` for each site. Keep credentials, local configuration, user data and logs out of Git.

| OpenID Connect | Value |
| --- | --- |
| Issuer | `https://auth.yahaha.net/api/auth` |
| Public client | `xiangqi-sprout` |
| Callback | `https://xiangqi.yahaha.net/auth/callback` |
| Authorization | Code + PKCE S256, scopes `openid profile`, no client secret |

The Worker reads authorization, token, JWKS and UserInfo endpoints from the issuer’s `/.well-known/openid-configuration`. Only the configured production HTTPS host accepts sign-in. Migration `0003_oidc_transactions.sql` stores single-use requests for ten minutes, scoped to browser, client and state. The callback checks the issuer and validates the ID token’s ES256 signature, issuer, audience, timestamps, nonce and applicable authorized party. Accounts use `(iss, sub)`. UserInfo must return the same subject.

For installations already on migration `0006`, apply `0007_record_fen.sql` **once** to the shared database. It adds a nullable `games.start_fen` column. Existing games keep their standard starting positions. Deploy Chess Sprout 0.4.1 or later first, followed by Xiangqi Sprout 0.5.0 or later. Both sites validate the entire shared change feed. Reopen older browser tabs and installed apps to load the new validators. For Chess FEN support, deploy Xiangqi Sprout 0.5.1 or later before Chess Sprout 0.5.0 or later. Both reuse the same column. Computer games from custom positions require version 0.6.0 or later on both sites, with no additional migration. Friend games from custom positions require both sites at 0.7.0 or later and reuse the same field. Refresh older tabs or installed apps before joining a position-based room.

For an existing pre-release installation, apply `0005_incremental_sync.sql` once on the shared database before deploying either new Worker. Deploy both Workers, then apply `0006_retire_snapshots.sql` once. This is a deliberate reset of old test saves. Sessions, OIDC transactions and the separate account service remain intact. The current client removes pre-release plaintext caches on launch. For a fresh database, apply all migrations in order.

Each site sets its own seven-day Secure, HttpOnly, SameSite=Lax host cookie. The session table holds digests and no upstream tokens. Tests use temporary P-256 keys, in-memory SQLite and a mock issuer to exercise cancellation, expiry, replay, identity mismatch, concurrent first sign-ins, profile isolation and logout. Use a dedicated test account for live checks across sites and browsers.

</details>

## Credits

[GPL-3.0](LICENSE) · React · Lucide · Original SVG artwork · jose · [chess.js](https://github.com/jhlywa/chess.js) · [elephantops](https://github.com/lucaferranti/elephantops) · [Stockfish.js 19.0.2 source and build scripts](https://github.com/nmrugg/stockfish.js/tree/v19.0.2). Dependencies retain their own licenses.

The red pieces use [Ma Shan Zheng](https://github.com/googlefonts/mashanzheng) ([license](public/licenses/MaShanZheng-OFL.txt)). The black pieces use [Yuji Syuku](https://github.com/Kinutafontfactory/Yuji) ([license](public/licenses/YujiSyuku-OFL.txt)). The river inscriptions are drawn for the board using the *Shuowen Jiezi* forms as a reference, as catalogued by [Kaiyuan Small Seal](https://github.com/frankslin/kaiyuan-small-seal-font).
