import { createRoot } from 'react-dom/client'
import { App } from './App'
import './index.css'
import { parseProjectId } from './projectId'
import { startProjectLoad } from './scratch'

// ?id=番号 が付いていれば、その作品を読み込む
const id = parseProjectId(new URLSearchParams(location.search).get('id') ?? '')
// 画面を描くのを待たずに、作品と実行部品を取りに行く
if (id) startProjectLoad(id)

// 画面の大きさを固定する。iPhone は viewport の指定だけでは拡大を止められないので、2 本指の拡大の操作そのものを止める
document.addEventListener('gesturestart', (e) => e.preventDefault())
document.addEventListener(
  'touchmove',
  (e) => {
    if (e.touches.length > 1) e.preventDefault()
  },
  // ボタンの領域は touchmove を document まで伝えない（touch.ts）ので、取り込みの段階で受ける
  { passive: false, capture: true },
)

createRoot(document.getElementById('root')!).render(<App id={id} />)
