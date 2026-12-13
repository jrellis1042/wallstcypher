# Wall St. Cypher — The Family League

**Built Dec 13, 2026** (Rashad approved Juju's all-business recommendations: "All of them"). Cypher stays **unpriced by Rashad's standing ruling** — the League is engagement only: family pride, never money, no entry fee, no prizes with a price tag. The invoice fence (§35) stands untouched.

## What it is

A seasonal paper-trading league played on the game the family already has. Every family profile is a league player automatically — no sign-up, no separate app. The League lives in the **Awards tab**, directly above the Family Leaderboard it is scored from.

## Format

- **Seasons are calendar quarters:** Winter (Dec–Feb) · Spring (Mar–May) · Summer (Jun–Aug) · Fall (Sep–Nov). **Season 1: Winter 2026–27**, forming now.
- **Standings = the family board, scored as a league.** League points = **Level × 100 + discipline score**. The table ranks by the board's own order (level, then practice account value, then discipline) and shows the points beside it — one table, no invented stats, served by the same `getfamilyleaderboard()` data the board already proves.
- **The weekly race:** the Owners Portal leaderboard already tracks XP this week + levels this week per player — that is the league's weekly form line. A player's week is read there; the season table is read in the Awards tab.
- **The champion:** whoever tops the table when the season turns is the League champion for that season — announced in the Owners Portal, remembered in the season record below. Trader Ready certification still outranks everything: a champion who is not Trader Ready gets the crown and the homework.

## Coach Tye's framing

Coach Tye (the gift's owner, the family's coach) keeps the table honest: practice funds only, discipline counts as much as levels, and nobody buys a rank — the League has nothing to sell and nothing to buy. Her standing line for the season: **"Levels get you on the table. Discipline keeps you there."**

## Season record

| Season | Champion | Notes |
|---|---|---|
| Winter 2026–27 | — (forming) | League built Dec 13, 2026; first table opens with the family's next levels |

## Build record (Dec 13, 2026)

- `index.html` — the Family League panel in the Awards tab (season note + standings table + the format in one paragraph).
- `app.js` — `leagueSeason()` + `renderLeague(rows)`, fed by the same rows as `renderFamilyLeaderboard()`; no new server call, no schema change; `node --check` clean.
- Verified locally: panel renders from board rows; empty board reads "Season forming — play a level to open the table."; signed-out state degrades to the same friendly refresh line as the board.
