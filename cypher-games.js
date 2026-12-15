// cypher-games.js — Wall St. Cypher competitive layer (Dec 15, 2026 merge build, W1-W6).
// Games / leaderboard / monthly contest / learn-to-earn / copy-a-leader.
// Play stack, coins and badges are practice funds / in-game currency only.
// REFINED W4 PRIZE RULING (Rashad, Dec 15, 2026 ~07:46 EST): the monthly
// Cypher Crown prize is $100 in REWARD CREDIT, transferable into real money.
// CROWN RULES + FUNDING GATE (Rashad approved Dec 15, 2026 ~08:06 EST):
// the official rules (CONTEST config below) govern the contest — entry
// closes after the 3rd trading day, qualification is 10 trades / 5 trading
// days / 3 securities, standings are provisional through a 3-business-day
// audit, identity is verified before payout (within 14 days), and the
// $100 credit is awarded ONLY in months the house has funded
// (CONTEST.crownFunded, default OFF — flipping it is a house act).
// Reward Credit can only be WON (the monthly Crown) — never bought: no
// deposits, no buy-ins, nothing in this game is sold. Transferring files a
// redemption REQUEST into the game's records; the house pays out MANUALLY.
// There is NO automatic payment, no payment rails, no card/bank collection
// and no external sign-in anywhere in this module.
// Seed rows are HOUSE participants, labelled "House" in the UI — they are
// house bots that keep the boards populated, never presented as real people.
// State is per-player in localStorage (the main game's server wallet/levels
// are untouched); server-side persistence is a named follow-on (see GAMES.md).
(function (global) {
  'use strict';
  var KEY = 'wsc_games_v1';
  var STANDARD_STACK = 100000; // W2: $100,000 standard starting stack for a new game
  var HEART_MAX = 5;
  var HEART_REGEN_MS = 30 * 60 * 1000; // W5: 1 heart regenerates every 30 minutes
  var PRIZE_CREDIT = 100; // W4: the Crown pays $100 of Reward Credit to the monthly champion (funded months only — see CONTEST.crownFunded).
  var CREDIT_STATUS = 'Requested — the house pays out manually';
  // CROWN OFFICIAL RULES + FUNDING GATE (approved by Rashad, Dec 15, 2026
  // ~08:06 EST — "Approve the Crown rules and funding gate — build
  // everything now, open the first paid Crown month when the $100 prize is
  // funded"; rules of record: cypher-crown-official-rules-draft.md,
  // Dec 15, 2026). crownFunded is the FUNDING GATE: default FALSE
  // (UNFUNDED). While off, the monthly contest runs title-and-board only,
  // the prize line says the credit arms when the month is funded, and NO
  // credit is awarded at contest close. Flipping the flag is a HOUSE ACT —
  // Rashad funds the $100 and the flag is set in this config; it is never
  // flipped by player action or by any UI in this module.
  var CONTEST = {
    crownFunded: false,
    minTrades: 10,           // prize qualification: at least 10 trades …
    minTradeDays: 5,         // … across at least 5 distinct trading days …
    minSecurities: 3,        // … and at least 3 distinct securities
    entryCloseTradingDay: 3, // entry closes AFTER the 3rd trading day of the contest month
    auditBusinessDays: 3,    // standings stay provisional until a 3-business-day house audit completes
    payoutDays: 14           // payout lands within 14 days after identity verification completes
  };
  var PRIZE_LINE_FUNDED = 'The Cypher Crown — $100 Reward Credit — transfer it into real money, or keep playing with it.';
  var PRIZE_LINE_UNFUNDED = 'The Cypher Crown — this month runs for the title and the board. The $100 Reward Credit arms when the month is funded.';
  function prizeLine() { return CONTEST.crownFunded ? PRIZE_LINE_FUNDED : PRIZE_LINE_UNFUNDED; }
  var FOOTER_DELAY = 'Prices delayed — Live Desk quotes refresh every 10 minutes in market hours via the quotes feed; Trade Floor prices are simulated practice prices that change once a day. Rankings update on the house cadence as trades and prices land.';

  // House seed leaders (W1/W6 furniture). Labelled House in every render.
  var HOUSE = [
    { id: 'house-bull', name: 'Marlo The Bull', house: true, baseReturn: 18.42, risk: 8, drawdown: -12.4, followers: 214, tickers: ['NVDA', 'AAPL'] },
    { id: 'house-sage', name: 'House Sage', house: true, baseReturn: 12.75, risk: 4, drawdown: -5.1, followers: 168, tickers: ['MSFT', 'GOOGL'] },
    { id: 'house-panther', name: 'House Panther', house: true, baseReturn: 9.31, risk: 6, drawdown: -8.7, followers: 121, tickers: ['AMZN', 'META'] },
    { id: 'house-owl', name: 'House Owl', house: true, baseReturn: 5.08, risk: 3, drawdown: -3.9, followers: 87, tickers: ['AAPL', 'MSFT'] },
    { id: 'house-rookie', name: 'House Rookie', house: true, baseReturn: -2.64, risk: 9, drawdown: -18.2, followers: 43, tickers: ['TSLA', 'AMD'] }
  ];
  var LESSONS = [
    { id: 'l1', title: 'What is a stock?', body: 'A stock is a tiny piece of a company. Buy one share and you own a slice — when the company grows, your slice can grow with it.', q: 'Buying one share means you…', choices: ['Own a tiny piece of the company', 'Lend the company money it must repay', 'Work for the company'], answer: 0, coins: 50, badge: 'First Slice' },
    { id: 'l2', title: 'Buy low, sell high — and patience', body: 'Prices move every day. Smart traders do not chase every jump; they pick a plan, buy at a price they like, and wait for their plan to play out.', q: 'A price dips for one day. The patient move is…', choices: ['Sell everything in a panic', 'Check your plan before you act', 'Buy with money you cannot spare'], answer: 1, coins: 50, badge: 'Patient Hand' },
    { id: 'l3', title: 'The 2% rule', body: 'Never risk more than 2% of your account on one trade. On a $100,000 game stack, that is $2,000 at risk — so one bad trade can never wipe you out.', q: 'On a $100,000 stack, the 2% rule caps your risk on one trade at…', choices: ['$200', '$2,000', '$20,000'], answer: 1, coins: 75, badge: 'Risk Manager Jr.' },
    { id: 'l4', title: 'What is a stop-loss?', body: 'A stop-loss is an exit you set in advance: if the price falls to your stop, the trade closes and your loss stays small and planned.', q: 'A stop-loss is…', choices: ['A guaranteed profit', 'A pre-set exit that caps your loss', 'A fee the house charges'], answer: 1, coins: 75, badge: 'Exit Planner' },
    { id: 'l5', title: 'Diversify — do not bet the house', body: 'Holding three or more different companies spreads your risk. If one has a bad week, the others can carry the portfolio.', q: 'Diversifying means…', choices: ['One stock, all in', 'Only cash, forever', 'Spreading across different companies'], answer: 2, coins: 100, badge: 'Spread the Risk' },
    { id: 'l6', title: 'Return is a percentage', body: 'Leaderboards rank by % return, not dollars — so a player who turns $100,000 into $110,000 (+10%) beats one who turns it into $105,000 (+5%), fair at any stack size.', q: 'The Arena leaderboard ranks players by…', choices: ['% return', 'Biggest single trade', 'Most trades placed'], answer: 0, coins: 100, badge: 'Percentage Pro' }
  ];

  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function money(n) { return '$' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function pct(n) { return (n >= 0 ? '+' : '') + Number(n || 0).toFixed(2) + '%'; }
  function $(id) { return document.getElementById(id); }
  // Deterministic pseudo price / daily drift for house leaders (seeded, stable per day).
  function seedNum(str) { var h = 0; for (var i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0; return h; }
  function leaderReturn(h) { var day = new Date().toISOString().slice(0, 10); var drift = ((seedNum(h.id + day) % 200) - 100) / 100; return h.baseReturn + drift; }
  function leaderPrice(ticker) { return 40 + (seedNum(ticker) % 220) + ((seedNum(ticker + new Date().toISOString().slice(0, 10)) % 900) / 100); }

  var me = null; // {username, display_name}
  function myRec() {
    var s = load(); if (!me) return null;
    if (!s[me.username]) {
      // W2 + W3: new player — $100,000 standard stack, auto-enrolled in the
      // always-running default public House Game and the monthly contest.
      s[me.username] = {
        cash: STANDARD_STACK, startCash: STANDARD_STACK, holdings: {}, lastPrice: {},
        coins: 0, badges: [], lessonsDone: {}, hearts: HEART_MAX, heartTs: Date.now(),
        following: {}, mirrored: {}, games: ['house', contestId(new Date())], trades: [], joined: new Date().toISOString(),
        // W4 Reward Credit: its own balance, VISIBLY SEPARATE from the play
        // stack above. Won only (the Crown) — never bought, never deposited.
        rewardCredit: 0, creditPending: 0, creditRequests: [], creditAwards: {},
        // Crown rules (Dec 15, 2026): the structured trade log the prize
        // qualification counts from, the 18+ entry confirmation, the
        // per-contest entry state ('open' | 'late', fixed at first entry),
        // and cumulative prizes per player (tracked for tax reporting).
        tradeLog: [], crownAdult: false, contestEntry: {}, cumulativePrizes: 0
      };
      // One entry per person: this record IS the entry — one per account.
      // The entry state for the current contest is fixed at first entry.
      s[me.username].contestEntry[contestId(new Date())] = entryOpen(new Date()) ? 'open' : 'late';
      save(s);
    }
    ensureCredit(s[me.username]);
    return s[me.username];
  }
  // Migration/defaults for records created before the Reward Credit ruling.
  function ensureCredit(r) {
    if (!r) return r;
    if (typeof r.rewardCredit !== 'number') r.rewardCredit = 0;
    if (typeof r.creditPending !== 'number') r.creditPending = 0;
    if (!Array.isArray(r.creditRequests)) r.creditRequests = [];
    if (!r.creditAwards || typeof r.creditAwards !== 'object') r.creditAwards = {};
    if (!Array.isArray(r.tradeLog)) r.tradeLog = [];
    if (typeof r.crownAdult !== 'boolean') r.crownAdult = false;
    if (!r.contestEntry || typeof r.contestEntry !== 'object') r.contestEntry = {};
    if (typeof r.cumulativePrizes !== 'number') r.cumulativePrizes = 0;
    return r;
  }
  // W4 award path: credit lands in the champion's Reward Credit balance —
  // never in the $100,000 play stack. Idempotent per contest (creditAwards).
  function awardCredit(rec, amount, cid) {
    ensureCredit(rec);
    if (cid && rec.creditAwards[cid]) return false; // already awarded for this contest
    rec.rewardCredit += amount;
    rec.cumulativePrizes = (rec.cumulativePrizes || 0) + amount; // cumulative prizes per player — tracked for tax reporting
    if (cid) rec.creditAwards[cid] = amount;
    rec.trades.push('👑 Cypher Crown: +' + money(amount) + ' Reward Credit landed in your Reward Credit balance (won, never bought — separate from your play stack).');
    return true;
  }
  // --- Crown contest mechanics (official rules, Dec 15, 2026) ---
  // A trading day is a weekday (Mon–Fri); exchange holidays are not
  // modelled in this local build — the published rules govern.
  function isWeekday(d) { var w = d.getDay(); return w >= 1 && w <= 5; }
  function tradingDaysElapsed(d) { // trading days from the 1st of d's month through d, inclusive
    var n = 0; var cur = new Date(d.getFullYear(), d.getMonth(), 1);
    var end = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    while (cur <= end) { if (isWeekday(cur)) n++; cur.setDate(cur.getDate() + 1); }
    return n;
  }
  // Entry closes AFTER the third trading day of the contest month: entry
  // is open while the elapsed trading-day count is <= 3.
  function entryOpen(d) { return tradingDaysElapsed(d) <= CONTEST.entryCloseTradingDay; }
  function addBusinessDays(d, n) { var out = new Date(d); var added = 0; while (added < n) { out.setDate(out.getDate() + 1); if (isWeekday(out)) added++; } return out; }
  // The entry state for a contest: the value fixed at first entry when one
  // is recorded; otherwise derived from when the player joined (entries
  // are automatic on first sign-in, so the join date is the entry date).
  function entryState(rec, cid) {
    if (rec.contestEntry && rec.contestEntry[cid]) return rec.contestEntry[cid];
    var month = cid.replace('contest-', '');
    var base = (rec.joined && rec.joined.slice(0, 7) === month) ? new Date(rec.joined) : new Date();
    return entryOpen(base) ? 'open' : 'late';
  }
  // Prize qualification, counted from the structured trade log for the
  // contest's month: >= 10 trades, >= 5 distinct trading days,
  // >= 3 distinct securities.
  function contestStats(rec, cid) {
    var month = cid.replace('contest-', ''); // 'YYYY-MM'
    var days = {}, secs = {}, n = 0;
    (rec.tradeLog || []).forEach(function (t) { if (t.date.slice(0, 7) === month) { n++; days[t.date] = 1; secs[t.ticker] = 1; } });
    return { trades: n, days: Object.keys(days).length, securities: Object.keys(secs).length };
  }
  function qualifies(rec, cid) {
    if (!rec.crownAdult) return false;                 // entrants must be 18+ (confirmed)
    if (entryState(rec, cid) !== 'open') return false;  // entered before entry closed
    var q = contestStats(rec, cid);
    return q.trades >= CONTEST.minTrades && q.days >= CONTEST.minTradeDays && q.securities >= CONTEST.minSecurities;
  }
  function recordTrade(rec, ticker, when) {
    ensureCredit(rec);
    var at = when || new Date();
    rec.tradeLog.push({ date: at.toISOString().slice(0, 10), ticker: String(ticker || '').toUpperCase(), at: at.toISOString() });
  }
  // W4 contest close (Crown rules, Dec 15, 2026): closing a contest
  // records PROVISIONAL standings — the board leader holds the title
  // provisionally until the house audit window (3 business days)
  // completes. The close is recorded once per contest in the shared store
  // (s.__closedContests). House seeds can never win the Crown — a house
  // champion is recorded for the title only; bots hold no credit balance.
  function closeMonthlyContest(cid) {
    var rows = boardRows(); // standings first (may create the player record)
    var s = load(); s.__closedContests = s.__closedContests || {};
    if (s.__closedContests[cid]) return s.__closedContests[cid];
    var champ = rows.length ? rows[0] : null;
    var closedAt = new Date();
    var close = { contestId: cid, championId: champ ? champ.id : null, championName: champ ? champ.name.replace(' (You)', '') : null, prize: PRIZE_CREDIT, funded: !!CONTEST.crownFunded, status: 'provisional', closedAt: closedAt.toISOString(), auditEnds: addBusinessDays(closedAt, CONTEST.auditBusinessDays).toISOString(), prizeAwarded: false, prizeWinnerId: null, playerQualified: null };
    s.__closedContests[cid] = close;
    save(s);
    return close;
  }
  // Finalize: runs once the audit window has passed. The prize winner is
  // the highest-ranked ELIGIBLE entrant; in this local build the player is
  // the only non-house entrant, so the player takes the prize when they
  // qualify. FUNDING GATE: the $100 Reward Credit lands ONLY when the
  // crownFunded flag is on at finalize — an unfunded month crowns the
  // title and awards nothing. Idempotent: a final contest never re-awards
  // (and awardCredit is itself idempotent per contest).
  function finalizeContest(cid) {
    var s = load(); var close = s.__closedContests && s.__closedContests[cid];
    if (!close || close.status === 'final') return close || null;
    if (new Date() < new Date(close.auditEnds)) return close; // audit window still running — standings stay provisional
    close.status = 'final';
    close.finalizedAt = new Date().toISOString();
    close.prizeFunded = !!CONTEST.crownFunded;
    if (me) {
      var rec = s[me.username];
      if (rec) {
        ensureCredit(rec);
        close.playerQualified = qualifies(rec, cid);
        if (close.prizeFunded && close.playerQualified) {
          if (awardCredit(rec, PRIZE_CREDIT, cid)) { close.prizeAwarded = true; close.prizeWinnerId = 'me'; }
        }
      }
    }
    s.__closedContests[cid] = close;
    save(s);
    return close;
  }
  // At any render after a month rolls over, close the previous month's
  // contest (once) so the Crown award actually lands instead of only
  // displaying a cadence — and finalize it once its audit window passes.
  function maybeClosePriorContest() {
    var now = new Date();
    var prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    var cid = contestId(prev);
    var s = load();
    if (!(s.__closedContests && s.__closedContests[cid])) closeMonthlyContest(cid);
    finalizeContest(cid);
  }
  // W4 transfer request: files a redemption request (player identity,
  // amount, date) into the game's records — both the player's own list and
  // the shared house queue s.__creditRequests — and moves the amount from
  // the available Reward Credit balance into "transfer pending" so it
  // cannot be double-spent while the house pays out manually.
  function fileTransferRequest(amount) {
    var s = load(); var rec = me ? s[me.username] : null; if (!rec) return { ok: false, error: 'Not signed in.' };
    ensureCredit(rec);
    amount = Math.round(Number(amount) * 100) / 100;
    if (!(amount > 0)) return { ok: false, error: 'Enter an amount above $0.00.' };
    if (amount > rec.rewardCredit) return { ok: false, error: 'That is more than your available Reward Credit (' + money(rec.rewardCredit) + ').' };
    // Audit/payout checkpoints ride on the record (Crown rules, Dec 15,
    // 2026): the house verifies identity before payout — idVerified /
    // idVerifiedAt are the checkpoint the house flips when verification
    // completes, and payoutDueBy is then set to verification + payoutDays
    // (14). cumulativePrizes snapshots the player's tracked prize total
    // for tax reporting.
    var req = { id: 'credit-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6), player: me.username, name: me.display_name, amount: amount, date: new Date().toISOString(), status: CREDIT_STATUS, idVerified: false, idVerifiedAt: null, payoutDueBy: null, payoutWindowDays: CONTEST.payoutDays, cumulativePrizes: rec.cumulativePrizes || 0 };
    rec.rewardCredit -= amount; rec.creditPending += amount;
    rec.creditRequests.push(req);
    s.__creditRequests = s.__creditRequests || []; s.__creditRequests.push(req);
    rec.trades.push('💸 Transfer requested: ' + money(amount) + ' of Reward Credit moved to transfer pending — ' + CREDIT_STATUS + '.');
    save(s);
    return { ok: true, request: req };
  }
  function contestId(d) { return 'contest-' + d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); }
  function contestName(d) { return d.toLocaleString('en-US', { month: 'long', year: 'numeric' }) + ' Cypher Crown'; }
  function portfolioValue(r) { var v = r.cash; Object.keys(r.holdings).forEach(function (t) { v += r.holdings[t] * (r.lastPrice[t] || 0); }); return v; }
  function myReturn(r) { return r.startCash ? ((portfolioValue(r) - r.startCash) / r.startCash) * 100 : 0; }
  function heartsNow(r) {
    var gained = Math.floor((Date.now() - r.heartTs) / HEART_REGEN_MS);
    if (gained > 0) { r.hearts = Math.min(HEART_MAX, r.hearts + gained); r.heartTs += gained * HEART_REGEN_MS; if (r.hearts >= HEART_MAX) r.heartTs = Date.now(); }
    return r.hearts;
  }
  function boardRows() {
    var rows = HOUSE.map(function (h) { return { name: h.name, house: true, ret: leaderReturn(h), id: h.id }; });
    if (me) { var r = myRec(); if (r) rows.push({ name: me.display_name + ' (You)', house: false, ret: myReturn(r), id: 'me' }); }
    rows.sort(function (a, b) { return b.ret - a.ret; });
    return rows;
  }
  function myRank() { var rows = boardRows(); for (var i = 0; i < rows.length; i++) if (rows[i].id === 'me') return i + 1; return null; }

  function render() {
    var r = me ? myRec() : null; if (!r) return;
    maybeClosePriorContest();
    r = myRec(); // re-read: a contest close above may have landed an award
    var s = load();
    // W1 leaderboard + W4 contest standings share the same ranked rows.
    var rows = boardRows();
    var medal = ['🥇', '🥈', '🥉'];
    var html = rows.map(function (x, i) { return '<tr' + (x.id === 'me' ? ' class="leader-first"' : '') + '><td><b>' + (medal[i] || ('#' + (i + 1))) + '</b></td><td><b>' + esc(x.name) + '</b>' + (x.house ? ' <span class="badge">House</span>' : '') + '</td><td><b>' + pct(x.ret) + '</b></td></tr>'; }).join('');
    if ($('arena-board')) $('arena-board').innerHTML = html;
    if ($('contest-board')) $('contest-board').innerHTML = html;
    if ($('arena-footer')) $('arena-footer').textContent = FOOTER_DELAY;
    if ($('contest-name')) $('contest-name').textContent = contestName(new Date());
    if ($('contest-prize')) $('contest-prize').textContent = prizeLine();
    // Champion line: the latest closed contest governs — provisional
    // while its audit window runs, final after. No close on record yet:
    // the title sits at the top of the live board.
    if ($('contest-champion')) {
      var closes = s.__closedContests || {}; var lastCid = Object.keys(closes).sort().pop(); var cl = lastCid ? closes[lastCid] : null;
      if (cl && cl.championName) {
        $('contest-champion').textContent = cl.status === 'final'
          ? ('👑 Cypher Crown champion: ' + cl.championName + ' took the ' + lastCid.replace('contest-', '') + ' Crown.' + (cl.prizeAwarded ? ' The $100 Reward Credit landed in the champion\'s Reward Credit balance.' : (cl.prizeFunded ? '' : ' That month was unfunded — title and board only, no credit awarded.')))
          : ('👑 Provisional Cypher Crown champion: ' + cl.championName + ' — standings stay provisional under house audit until ' + new Date(cl.auditEnds).toLocaleDateString('en-US') + ', then the Crown is final.');
      } else {
        $('contest-champion').textContent = rows.length ? ('👑 The Crown sits at the top of this board — whoever leads when the month closes takes the title, subject to audit.') : '';
      }
    }
    // Crown entry status (this player, this month): entry window,
    // 18+ confirmation, and live qualification progress.
    if ($('contest-entry')) {
      var cidNow = contestId(new Date());
      var stNow = entryState(r, cidNow);
      var qNow = contestStats(r, cidNow);
      $('contest-entry').innerHTML = '<b>👑 Your Crown entry — ' + esc(contestName(new Date())) + ':</b> ' +
        (stNow === 'open' ? 'Entry is <b>open</b> — it closes after the third trading day of the month.' : 'Entry for this month\'s Crown <b>closed</b> after the third trading day — you ride the House Game board; Crown entry opens again on the 1st.') +
        '<br><span class="small">Prize qualification: ' + qNow.trades + '/' + CONTEST.minTrades + ' trades · ' + qNow.days + '/' + CONTEST.minTradeDays + ' trading days · ' + qNow.securities + '/' + CONTEST.minSecurities + ' securities' + (r.crownAdult ? ' · 18+ confirmed ✓' : ' · 18+ not yet confirmed') + (qualifies(r, cidNow) ? ' · <b>Qualified for the Crown prize</b> (funded months)' : '') + ' · One entry per person — this account is your entry.</span>' +
        (r.crownAdult ? '' : '<br><button type="button" class="btn" id="btn-crown-adult" style="margin-top:8px">I\'m 18 or older — enter me for the Crown</button>');
    }
    // W1: own rank pinned in the portfolio (Wallet) view.
    if ($('my-rank-pin')) $('my-rank-pin').innerHTML = '<b>🏟️ Arena — House Game:</b> your rank is <b>#' + myRank() + '</b> of ' + rows.length + ' · Game stack ' + money(portfolioValue(r)) + ' (' + pct(myReturn(r)) + ' on your ' + money(r.startCash) + ' start) · ' + r.coins + ' Cypher Coins · ♥ ' + heartsNow(r) + '/' + HEART_MAX + '<br><b>🏆 Reward Credit: ' + money(r.rewardCredit) + '</b> — won, never bought' + (r.creditPending > 0 ? ' · <b>' + money(r.creditPending) + ' in transfer pending</b>' : '') + ' · Separate from your play stack above.';
    // W4 Reward Credit block (Wallet view): its own labelled balance line,
    // the transfer-to-real-money request action, and the player's requests.
    if ($('reward-credit')) $('reward-credit').innerHTML =
      '<span class="small">REWARD CREDIT — WON, NEVER BOUGHT</span>' +
      '<div class="wallet-bal">' + money(r.rewardCredit) + '</div>' +
      '<p class="small">Won only in the monthly Cypher Crown. This is <b>not</b> practice money and <b>not</b> part of your ' + money(r.startCash) + ' play stack. Transfer it into real money, or keep playing with it.' + (r.creditPending > 0 ? '<br><b>' + money(r.creditPending) + ' in transfer pending</b> — held while the house pays out, so it cannot be spent twice.' : '') + '</p>' +
      '<label for="credit-amount">Amount to transfer (Reward Credit $)</label>' +
      '<input type="number" id="credit-amount" min="0.01" step="0.01" placeholder="0.00">' +
      '<div class="wallet-actions" style="display:flex;gap:8px;margin-top:10px"><button type="button" class="btn" id="btn-credit-transfer">Transfer to real money</button></div>' +
      '<div class="msg" id="credit-msg"></div>' +
      (r.creditRequests.length ? '<h4>Your transfer requests</h4>' + r.creditRequests.slice().reverse().map(function (q) { return '<div class="feed-item"><div><b>' + money(q.amount) + '</b> · ' + esc(new Date(q.date).toLocaleString('en-US')) + '<br><span class="small">Status: ' + esc(q.status) + '<br>Identity verification: ' + (q.idVerified ? 'verified ✓ — payout lands within ' + (q.payoutWindowDays || CONTEST.payoutDays) + ' days of verification' : 'required before payout — the house verifies your identity against this account first') + '</span></div></div>'; }).join('') : '<p class="small">No transfer requests yet.</p>');
    if ($('arena-my')) $('arena-my').innerHTML = 'Your House Game stack: <b>' + money(portfolioValue(r)) + '</b> · Return <b>' + pct(myReturn(r)) + '</b> · Rank <b>#' + myRank() + '</b> · Cypher Coins <b>' + r.coins + '</b> · Badges: ' + (r.badges.length ? esc(r.badges.join(', ')) : 'none yet — finish a lesson below');
    // W2/W3 games list: house game + monthly contest + private games (local store).
    var games = [{ name: '🏠 The House Game (default public — always running)', rules: 'Starts ' + money(STANDARD_STACK) + ' · Margin off · Shorts off · Public — every new player is auto-enrolled, nobody enters an empty room.' },
      { name: '👑 ' + contestName(new Date()) + ' (monthly public contest)', rules: prizeLine() + ' · Bragging board below; private leagues stay bragging-rights only.' }];
    (s.__private || []).forEach(function (g) { games.push({ name: '🔒 ' + g.name + ' (private league — bragging rights only)', rules: money(g.startCash) + ' start · ' + g.start + ' → ' + g.end + ' · Margin ' + (g.margin ? 'on' : 'off') + ' · Shorts ' + (g.shorts ? 'on' : 'off') + ' · ' + (g.invite ? 'Invite-only (code ' + g.code + ')' : 'Public') + ' · Host rulebook game' }); });
    if ($('arena-games')) $('arena-games').innerHTML = games.map(function (g) { return '<div class="feed-item"><div><b>' + esc(g.name) + '</b><br><span class="small">' + esc(g.rules) + '</span></div></div>'; }).join('');
    // W5 lessons
    if ($('arena-lessons')) $('arena-lessons').innerHTML = LESSONS.map(function (L) {
      var done = !!r.lessonsDone[L.id];
      return '<div class="feed-item"><div style="flex:1"><b>' + esc(L.title) + '</b> — +' + L.coins + ' Cypher Coins · Badge: ' + esc(L.badge) + (done ? ' · ✓ Done' : '') + '<br><span class="small">' + esc(L.body) + '</span>' +
        (done ? '' : '<br><span class="small"><b>' + esc(L.q) + '</b></span><br>' + L.choices.map(function (c, i) { return '<button type="button" class="icon-btn" data-lesson="' + L.id + '" data-choice="' + i + '">' + esc(c) + '</button> '; }).join('')) + '</div></div>';
    }).join('') + '<p class="small">Hearts: ♥ ' + heartsNow(r) + '/' + HEART_MAX + ' — a wrong answer costs 1 heart. Hearts regenerate: 1 heart every 30 minutes. Cypher Coins and badges are in-game only.</p><div class="msg" id="lesson-msg"></div>';
    // W6 copy-a-leader
    if ($('arena-leaders')) $('arena-leaders').innerHTML = HOUSE.map(function (h) {
      var following = !!r.following[h.id];
      return '<div class="feed-item"><div style="flex:1"><b>' + esc(h.name) + '</b> <span class="badge">House</span><br><span class="small">Return ' + pct(leaderReturn(h)) + ' · Risk score ' + h.risk + '/10 · Max drawdown ' + h.drawdown + '% · Followers ' + (h.followers + (following ? 1 : 0)) + ' · Trades: ' + h.tickers.join(', ') + '</span></div>' +
        '<button type="button" class="icon-btn" data-follow="' + h.id + '">' + (following ? 'Following ✓ (mirroring on)' : 'Follow + mirror trades') + '</button></div>';
    }).join('') + '<p class="small">Following a leader mirrors their house signal trades into your House Game stack, in-game only. House leaders are house bots — labelled House, never real people.</p>' +
      (r.trades.length ? '<h4>Mirror / trade log</h4>' + r.trades.slice(-8).reverse().map(function (t) { return '<div class="feed-item"><div>' + esc(t) + '</div></div>'; }).join('') : '');
    bind(r);
  }
  function bind(r) {
    document.querySelectorAll('[data-lesson]').forEach(function (b) {
      b.onclick = function () {
        var L = LESSONS.filter(function (x) { return x.id === b.dataset.lesson; })[0]; var s = load(); var rec = s[me.username];
        if (heartsNow(rec) <= 0) { var m = $('lesson-msg'); if (m) { m.textContent = 'Out of hearts — hearts regenerate 1 every 30 minutes. Come back soon.'; m.className = 'msg bad'; } save(s); return; }
        if (Number(b.dataset.choice) === L.answer) { rec.lessonsDone[L.id] = true; rec.coins += L.coins; if (rec.badges.indexOf(L.badge) < 0) rec.badges.push(L.badge); rec.trades.push('📖 Lesson "' + L.title + '" complete: +' + L.coins + ' Cypher Coins, badge "' + L.badge + '"'); }
        else { rec.hearts = Math.max(0, rec.hearts - 1); if (rec.hearts === HEART_MAX - 1) rec.heartTs = Date.now(); rec.trades.push('📖 Lesson "' + L.title + '": wrong answer — lost 1 heart (♥ ' + rec.hearts + '/' + HEART_MAX + ', regenerates 1 every 30 minutes)'); }
        save(s); render();
      };
    });
    document.querySelectorAll('[data-follow]').forEach(function (b) {
      b.onclick = function () {
        var s = load(); var rec = s[me.username]; var h = HOUSE.filter(function (x) { return x.id === b.dataset.follow; })[0];
        if (rec.following[h.id]) { delete rec.following[h.id]; rec.trades.push('Stopped following ' + h.name + ' — mirroring off.'); }
        else {
          rec.following[h.id] = true;
          // Mirror today's deterministic house signal trade for this leader.
          var today = new Date().toISOString().slice(0, 10); var key = h.id + ':' + today;
          if (!rec.mirrored[key]) {
            var t = h.tickers[seedNum(key) % h.tickers.length]; var price = leaderPrice(t); var qty = Math.max(1, Math.round(h.risk / 2));
            var cost = price * qty;
            if (rec.cash >= cost) { rec.cash -= cost; rec.holdings[t] = (rec.holdings[t] || 0) + qty; rec.lastPrice[t] = price; rec.trades.push('🪞 Mirrored ' + h.name + ' (House): bought ' + qty + ' ' + t + ' at ' + money(price) + ' into your House Game stack.'); }
            rec.mirrored[key] = true;
          } else { rec.trades.push('Following ' + h.name + ' — today\'s signal already mirrored.'); }
        }
        save(s); render();
      };
    });
    var adult = $('btn-crown-adult');
    if (adult) adult.onclick = function () {
      var s2 = load(); var rec2 = s2[me.username]; if (!rec2) return;
      ensureCredit(rec2); rec2.crownAdult = true;
      rec2.trades.push('👑 Crown entry confirmed: 18 or older — this account is your one entry.');
      save(s2); render();
    };
    var transfer = $('btn-credit-transfer');
    if (transfer) transfer.onclick = function () {
      var amtEl = $('credit-amount');
      var res = fileTransferRequest(amtEl && amtEl.value !== '' ? amtEl.value : (myRec() || {}).rewardCredit);
      render();
      var m = $('credit-msg'); if (m) { m.textContent = res.ok ? ('Transfer request filed: ' + money(res.request.amount) + ' on ' + new Date(res.request.date).toLocaleString('en-US') + ' — ' + res.request.status) : res.error; m.className = 'msg ' + (res.ok ? 'ok' : 'bad'); }
    };
    var create = $('btn-create-game');
    if (create && !create.dataset.bound) { create.dataset.bound = '1'; create.onclick = function () {
      var s = load(); s.__private = s.__private || [];
      var g = { name: ($('game-name').value || 'My League').slice(0, 40), start: $('game-start').value || new Date().toISOString().slice(0, 10), end: $('game-end').value || '', startCash: Number($('game-cash').value) || STANDARD_STACK, margin: $('game-margin').checked, shorts: $('game-shorts').checked, invite: $('game-invite').value === 'invite', code: 'CYPHER-' + Math.random().toString(36).slice(2, 6).toUpperCase() };
      s.__private.push(g); var rec = s[me.username]; if (rec) rec.games.push(g.name);
      save(s); render(); var m = $('game-msg'); if (m) { m.textContent = 'Private game created: ' + g.name + ' — bragging rights only.' + (g.invite ? ' Invite code: ' + g.code : ''); m.className = 'msg ok'; }
    }; }
  }
  global.WSCGames = {
    STANDARD_STACK: STANDARD_STACK, HEART_REGEN_MS: HEART_REGEN_MS, PRIZE_LINE: prizeLine(), PRIZE_CREDIT: PRIZE_CREDIT, CREDIT_STATUS: CREDIT_STATUS, FOOTER_DELAY: FOOTER_DELAY,
    // Crown rules + funding gate (Dec 15, 2026): CONTEST is the contest
    // config of record — crownFunded lives here and nowhere else. The
    // house flips it by editing this config when a month is funded.
    CONTEST: CONTEST, prizeLine: prizeLine, entryOpen: entryOpen, contestStats: contestStats, qualifies: qualifies, finalizeContest: function (cid) { var c = finalizeContest(cid); render(); return c; },
    // W4 Reward Credit surface (used by the Wallet block + verification):
    creditBalance: function () { var r = me ? myRec() : null; return r ? { available: r.rewardCredit, pending: r.creditPending, requests: r.creditRequests.slice() } : null; },
    awardRewardCredit: function (amount, cid) { if (!me) return false; var s = load(); var rec = s[me.username]; if (!rec) return false; var ok = awardCredit(rec, Number(amount) || 0, cid || null); save(s); render(); return ok; },
    closeMonthlyContest: function (cid) { var c = closeMonthlyContest(cid); render(); return c; },
    requestTransfer: function (amount) { var res = fileTransferRequest(amount); render(); return res; },
    onSession: function (profile) { if (!profile) return; me = { username: profile.username, display_name: profile.display_name }; myRec(); render(); },
    onTrade: function (t) { if (!me || !t) return; var s = load(); var r = s[me.username]; if (!r) return;
      recordTrade(r, t.ticker); // Crown qualification counts from the structured trade log
      var price = Number(t.price) || leaderPrice(t.ticker); var qty = Number(t.qty) || 1;
      if (t.side === 'buy' && r.cash >= price * qty) { r.cash -= price * qty; r.holdings[t.ticker] = (r.holdings[t.ticker] || 0) + qty; }
      else if (t.side === 'sell' && (r.holdings[t.ticker] || 0) >= qty) { r.holdings[t.ticker] -= qty; r.cash += price * qty; }
      else { r.trades.push('🎮 Your ' + t.side + ' of ' + qty + ' ' + t.ticker + ' counted on the Arena board (stack unchanged — not enough game cash/shares to mirror it).'); save(s); render(); return; }
      r.lastPrice[t.ticker] = price; r.trades.push('🎮 Arena mirror: ' + t.side + ' ' + qty + ' ' + t.ticker + ' at ' + money(price) + ' in your House Game stack.'); save(s); render();
    },
    render: render
  };
})(window);
