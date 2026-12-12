// Scratch を動かす部品（TurboWarp scaffolding、ビルド済みの 1 ファイル）を public/vendor に置く。
// バンドラーを通さず <script> で読み込むので、node_modules からそのままコピーする。
import { copyFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const from = join(root, 'node_modules', '@turbowarp', 'scaffolding', 'dist', 'scaffolding-min.js')
const toDir = join(root, 'public', 'vendor')
mkdirSync(toDir, { recursive: true })
copyFileSync(from, join(toDir, 'scaffolding-min.js'))
