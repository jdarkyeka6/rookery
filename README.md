# Rookery

Play chess against 15 bots rated from 100 to 3000 Elo, then review any game for free, as often as you like.

Everything runs in the browser: the bots and the game review both use Stockfish compiled to WebAssembly, so there is no server to pay for.

## Engines

- Every bot except the top one, and game review, use the small single-threaded Stockfish build (about 2 MB).
- Apex, the top bot, uses the full-size Stockfish network on every available core (about 95 MB, downloaded the first time someone plays it). Threads need a cross-origin isolated page, so `vercel.json` and `vite.config.ts` send the two required headers. Browsers without thread support fall back to the small build.

## How the bot ratings were set

Bots rated 2000 and up use Stockfish's built-in Elo limiter. The bots below that pick among all legal moves with a
"wander" setting, and `scripts/calibrate.ts` measured what rating each setting plays at by running about 3,700 games
between settings and against the limiter at 1320 to 2100. Each bot's setting was then chosen to match its label.

These are engine-scale ratings. They make the ladder consistent, so a 200-point gap between two bots means what it
should, but they are not the same as a rating on a human site. Below 1320 there is no fixed reference, so the lowest
bots are placed by chaining results downward and are the least certain.

## Run it

```
npm install
npm run dev
```

`npm run build` produces a static site in `dist/`.

## Where things are

- `src/engine.ts` – UCI wrapper around the Stockfish web worker
- `src/bots.ts` – the bot ladder, time controls, and how each bot picks a move
- `src/review.ts` – game analysis, move classification and accuracy
- `src/PlayView.tsx`, `src/ReviewView.tsx` – the play and review screens

## Licence note

The files in `public/engine/` (copied there at build time) are Stockfish (via the `stockfish` npm package), which is licensed under GPLv3.
