// Copies the Stockfish workers and their WebAssembly files from the npm package
// into public/engine so the app can load them. Runs before `dev` and `build`.
//
// - lite-single: small (about 2 MB), used by every bot and by game review.
// - full: the full-size network with threads (about 95 MB), used only by Apex.
import { copyFileSync, mkdirSync } from 'node:fs'

mkdirSync('public/engine', { recursive: true })
for (const build of ['stockfish-19-lite-single', 'stockfish-19']) {
  for (const ext of ['js', 'wasm']) {
    copyFileSync(`node_modules/stockfish/bin/${build}.${ext}`, `public/engine/${build}.${ext}`)
  }
}
