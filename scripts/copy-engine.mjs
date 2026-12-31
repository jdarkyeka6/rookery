// Copies the Stockfish worker and its WebAssembly file from the npm package into
// public/engine so the app can load them. Runs before `dev` and `build`.
import { copyFileSync, mkdirSync } from 'node:fs'

mkdirSync('public/engine', { recursive: true })
for (const ext of ['js', 'wasm']) {
  const name = `stockfish-19-lite-single.${ext}`
  copyFileSync(`node_modules/stockfish/bin/${name}`, `public/engine/${name}`)
}
