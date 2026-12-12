import { createRoot } from 'react-dom/client'
import { App } from './App'
import './index.css'
import { parseProjectId } from './projectId'

// ?id=番号 が付いていれば、その作品を読み込む
const id = parseProjectId(new URLSearchParams(location.search).get('id') ?? '')

createRoot(document.getElementById('root')!).render(<App id={id} />)
