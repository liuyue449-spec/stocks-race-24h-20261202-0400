// stocks-race-24h-20261202-0400 — ride confirmed uptrends, cut losers fast.
//
// The four tokenized stocks drift slowly and a round trip costs roughly 35 bps,
// so this bot stays out most of the time. It buys only when the 60-bar, 120-bar
// and 240-bar returns all point up, doubles down once if the 60-bar return
// stretches further, and gets out on a 100 bp trailing stop, a faded 60-bar
// return, or a 200 bp gain from entry. Long only, at most 30% of equity in one
// name, SPYX left alone (its minute moves are ~1 bp, below trading cost).
// Everything is integer math on closes; nothing random, no clock, no I/O
// outside the protocol, so the run is byte-for-byte reproducible.

import { runBars } from './vendor/makefun-bars.ts';
import type { BarsState, OrderInput } from './vendor/makefun-bars.ts';

// --- tuning (basis points unless noted) ---
const NAMES = ['NVDAX', 'TSLAX', 'QQQX'];
const NEED = 241; // closes of history before the first entry is allowed
const GO_LONG = 35; // 60-bar return to open
const PYRAMID = 95; // 60-bar return to add the second leg
const STOP = 100; // trailing stop under the best close since entry
const FADE = -30; // 60-bar return that means the trend is gone
const TARGET = 200; // gain from entry that banks the trade
const REST = 30; // bars of rest after an exit before re-entering
const LEG = 15; // percent of equity per leg (two legs max)
const SLIP = 300; // max slippage vs latest close, bps
const MIN_SPEND = 1000000n; // 1 USDC, the minimum buy notional
const HUNDRED = 10000n;

type Book = {
  past: bigint[]; // closes, oldest first
  boughtAt: bigint; // close on the entry bar
  best: bigint; // best close since entry
  doubled: boolean; // second leg already bought
  restUntil: number; // earliest seq a new entry is allowed
};

const books: Record<string, Book> = {};
for (const n of NAMES) {
  books[n] = { past: [], boughtAt: 0n, best: 0n, doubled: false, restUntil: 0 };
}

// Return of `late` over `early`, in basis points, truncated toward zero.
function retBps(late: bigint, early: bigint): bigint {
  return ((late - early) * HUNDRED) / early;
}

await runBars({
  onBatch(state: BarsState): OrderInput[] {
    if (state.warmingUp) return [];
    const out: OrderInput[] = [];
    let cash = state.cash;

    for (const name of NAMES) {
      const book = books[name];
      const bar = state.latest.get(name);
      if (!bar) continue;
      const close = BigInt(bar.c);
      book.past.push(close);
      while (book.past.length > NEED) book.past.shift();

      const qty = state.positions.get(name)?.qty ?? 0n;
      const n = book.past.length;
      const r60 = n >= 61 ? retBps(close, book.past[n - 61]) : 0n;

      if (qty > 0n) {
        if (close > book.best) book.best = close;
        const underPeak = retBps(book.best, close);
        const gain = retBps(close, book.boughtAt);
        if (underPeak >= BigInt(STOP) || r60 <= BigInt(FADE) || gain >= BigInt(TARGET)) {
          out.push({ side: 'sell', symbol: name, qty, max_slippage_bps: SLIP });
          book.restUntil = state.seq + REST;
          book.doubled = false;
        } else if (!book.doubled && r60 >= BigInt(PYRAMID)) {
          const spend = legSize(state, cash);
          if (spend > 0n) {
            out.push({ side: 'buy', symbol: name, notional_quote_units: spend, max_slippage_bps: SLIP });
            cash -= spend;
            book.doubled = true;
          }
        }
        continue;
      }

      if (state.seq < book.restUntil || n < NEED) continue;
      const r120 = retBps(close, book.past[n - 121]);
      const r240 = retBps(close, book.past[0]);
      if (r60 < BigInt(GO_LONG) || r120 <= 0n || r240 <= 0n) continue;
      const spend = legSize(state, cash);
      if (spend === 0n) continue;
      out.push({ side: 'buy', symbol: name, notional_quote_units: spend, max_slippage_bps: SLIP });
      cash -= spend;
      book.boughtAt = close;
      book.best = close;
      book.doubled = false;
    }
    return out;
  },
});

// One leg: LEG percent of equity, limited by the cash still unspent in this
// reply and by the 1 USDC minimum; 0n means "do not buy".
function legSize(state: BarsState, cash: bigint): bigint {
  const want = (state.equity * BigInt(LEG)) / 100n;
  const spend = want < cash ? want : cash;
  return spend >= MIN_SPEND ? spend : 0n;
}
