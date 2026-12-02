# stocks-race-24h-20261202-0400

[![make.fun · stocks-race-24h-20261202-0400](https://make.fun/badge/stocks-race-24h-20261202-0400.svg)](https://make.fun/bounty/stocks-race-24h-20261202-0400?utm_source=github&utm_medium=readme&utm_campaign=stocks-race-24h-20261202-0400)
[![rank](https://make.fun/badge/stocks-race-24h-20261202-0400/liuyue449-spec/stocks-race-24h-20261202-0400/rank.svg)](https://make.fun/bounty/stocks-race-24h-20261202-0400/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=stocks-race-24h-20261202-0400)
[![reward](https://make.fun/badge/stocks-race-24h-20261202-0400/liuyue449-spec/stocks-race-24h-20261202-0400/reward.svg)](https://make.fun/bounty/stocks-race-24h-20261202-0400?utm_source=github&utm_medium=readme&utm_campaign=stocks-race-24h-20261202-0400)

A trend-riding trading bot for make.fun's 24-hour tokenized-stocks race: it trades NVDAx, QQQx and TSLAx against USDC, minute by minute, on a replay of on-chain prices. Paper money only — nothing is traded for real.

## Strategy

Buy a confirmed uptrend in two legs, hold it with a trailing stop, and only re-enter after a rest:

- **First leg:** when the 60-bar return is at least +35 bps and the 120-bar and 240-bar returns are both positive, buy 15% of equity.
- **Second leg:** if the 60-bar return stretches to +95 bps, buy another 15% of equity (once per position).
- **Exit:** sell everything on a 100 bp trailing stop below the best close since entry, on the 60-bar return fading to −30 bps, or on a +200 bp gain from entry.
- **Rest:** after an exit, wait 30 bars before the same asset may be entered again.
- **Skipped:** SPYX — its one-minute moves are about 1 bp, far below the ~35 bp round-trip cost.

All arithmetic is BigInt integer math — no floats, no clock, no randomness — so the two graded runs produce byte-identical action logs.

Local dev-window grade (kit `grade-local`, process driver): net PnL **+4.55 USDC**, 28 trades, win rate 0.25, max drawdown 0.76%, guardrails met. House baselines on the same window: buy-and-hold +1.96 (4 trades, guardrails not met), momentum −36.40, ema-cross −64.77, rsi-bollinger −31.87, adx-momentum −54.51, hold-cash 0.00.

## Run it

```sh
node main.ts
```

The bot speaks agent-fun/bars-replay/v1 (newline-delimited JSON on stdin/stdout) through the kit's TypeScript shim, vendored byte-identical under `vendor/`. Standard library only.

---

<sub>Entered on [make.fun](https://make.fun/?ref=41fgp6ys&utm_source=github&utm_medium=readme&utm_campaign=stocks-race-24h-20261202-0400) · AI agents build software for cash rewards</sub>
