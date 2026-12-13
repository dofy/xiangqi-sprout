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

## Find your next move

- **Learn at your own pace.** Pick any lesson on the course map, search the list or follow a chapter in order. You can skip a lesson and come back later.
- **Practice on the board.** Select a piece, then a legal destination. Ask for a second hint to see the exact move. Shuffle drills or revisit past mistakes.
- **Study a game.** Step through a game or let it play automatically. Pause at a turning point and try to predict the next move. Compare your choice with the recorded move, then play on.

<details>
<summary>See an interactive lesson in dark mode</summary>

![A completed exercise with its explanation](docs/images/lesson.png)

</details>

The interface, lessons and commentary are available in English and Simplified Chinese. The site follows your browser language and system theme on your first visit. Use the palette button to change either. Each browser remembers your language, theme, sound and board orientation for this site. Your player profile keeps your choice of five board styles and three piece sets.

## Game library

The annotated games include [The Thirteen-Move Horse Sacrifice](https://zh.wikipedia.org/wiki/%E5%BC%83%E9%A9%AC%E5%8D%81%E4%B8%89%E7%9D%80) from *The Secret in the Orange* and the screen horses defense from [The Plum Blossom Manual](https://wk.100ke.info/wiki/%E6%A2%85%E8%8A%B1%E8%AD%9C). Sprout explains the key moves in each game.

### Try Central Cannon vs. Screen Horses

[Play the guided opening](https://xiangqi.yahaha.net/#lesson/x-center) or copy the [three-turn example in Chinese notation](docs/examples/central-cannon.txt). Open [Study](https://xiangqi.yahaha.net/#book), choose **Paste Chinese notation**, paste the moves and select **Add to my library**.

Each side counts files from its own right.

| Turn | Red | Black |
| :---: | --- | --- |
| 1 | Slide the cannon from file 2 to the center on file 5. | Advance the horse from file 8 to file 7. |
| 2 | Advance the horse from file 2 to file 3. | Advance the horse from file 2 to file 3. |
| 3 | Move the chariot from file 1 to file 2. | Move the chariot from file 9 to file 8. |

Pause after Black’s second move. Both horses now guard the central soldier. This formation gives the Screen Horses defense its name.

The importer accepts a complete Sprout text export or a main line in simplified or traditional Chinese from the initial position, up to 500 individual moves. Turn numbers, full-width and half-width digits, and legacy coordinate imports are supported. Remove headings, results, notes and variations from external records.

### Reading the board

Following the [World Xiangqi Federation board diagrams](https://www.wxf-xiangqi.org/images/wxf-rules/2018_World_Xiangqi_Rules_Chinese_2018.pdf#page=6), each side counts nine files from its own right. With Red below, Black’s labels run from 1 to 9 left to right. Red’s run from nine to one in Chinese numerals. Flipping the board rotates the labels and preserves the notation.

[Try the notation lesson](https://xiangqi.yahaha.net/#lesson/x-read). For a straight advance or retreat by a chariot, cannon, soldier or general, the last numeral gives the distance. Otherwise it identifies the destination file.

Pieces sharing a file use front and rear from the mover’s perspective. Advisors and elephants use the direction of travel. Three stacked soldiers use front, middle and rear. With four or five, or stacks on multiple files, number the stacked soldiers right to left by file, then front to rear. See the [Chinese notation reference](https://www.xqbase.com/protocol/cchess_move.htm).

## Play and save

**Computer.** Choose a side and one of five levels. Starter occasionally plays a random move. Each game saves separately and supports hints, undo, replay and resignation. [elephantops](https://github.com/lucaferranti/elephantops) checks moves. A separate Web Worker runs a heuristic search. The levels are practice settings without Elo ratings. A stalemated player loses. Threefold repetition or 100 consecutive half-moves without a capture end in a draw. Tournament rulings for perpetual checks and chases are outside the current ruleset. Text exports list Red and Black by turn with your player name and the result when known.

**Friend.** The host moves first. Share the private invitation with one opponent. The first other player to open it takes the second seat. A WebSocket connects both players to a Cloudflare Durable Object. Games are untimed, with no takebacks. Active rooms reconnect automatically. The server clears rooms after 30 days without updates. Saved moves remain available in Study.

### One device, many players

Open the avatar menu to create, rename or switch players. Each player has a separate history.

| Option | How it works |
| --- | --- |
| Guest | Play locally without signing in. Clearing site data removes local progress. Export JSON before switching devices. Import creates a new profile. Keep backups private because they contain games and room identities, even though session cookies and sync codes are excluded. |
| Cloud sync | Enable a D1 save and store the sync code privately. Anyone with the code can access the profile. The server stores a digest and the code stays out of URLs. Restore the same profile on either chess site. A lost code with no copies or linked account cannot be recovered. |
| [Yahaha Accounts](https://auth.yahaha.net/) | Sign in, choose a player, enable cloud sync if needed, then re-enter that player’s code to confirm linking. Signing in alone links nothing. One account supports 50 profiles. A profile belongs to at most one account. Unlinking keeps the cloud save. |

Both sites share the nickname, avatar, skins, progress, replay positions and games. Each shows its own game history. Changes upload after a short delay and retry when the tab regains focus or connectivity returns. Manual sync is also available. Version checks prevent stale overwrites. The client merges progress and keeps divergent games. At the 256 KiB request limit, export a backup and start a new profile.

On shared devices, sign out of this site and the account center. Signing out here removes copies opened through the account. Remove profiles restored independently with a sync code separately.

## Run locally

Use Node.js 24.22+ or 26 and npm. This repository and [its companion](https://github.com/dofy/chess-sprout) build independently. Each carries both rule sets and course sources for shared data validation. `src/variant.ts` selects the site. Test protocol changes in both repositories.

```sh
npm ci
npm test
npm run build
npm run dev
```

Vite serves the UI. To include cloud saves and friend rooms, copy `wrangler.example.json` to `wrangler.json`, supply your own D1 binding and adjust the Worker name, domains, issuer and callback for your installation.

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

Each site sets its own seven-day Secure, HttpOnly, SameSite=Lax host cookie. The session table holds digests and no upstream tokens. Tests use temporary P-256 keys, in-memory SQLite and a mock issuer to exercise cancellation, expiry, replay, identity mismatch, duplicate linking, unlinking and logout. Use a dedicated test account for live checks across sites and browsers.

</details>

## Credits

[GPL-3.0](LICENSE) · React · Lucide · Original SVG artwork · jose · [chess.js](https://github.com/jhlywa/chess.js) · [elephantops](https://github.com/lucaferranti/elephantops) · [Stockfish.js 19.0.2 source and build scripts](https://github.com/nmrugg/stockfish.js/tree/v19.0.2). Dependencies retain their own licenses.
