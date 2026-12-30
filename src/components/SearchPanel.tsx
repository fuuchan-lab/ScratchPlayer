import { useEffect, useRef, useState } from 'react'
import type { ProjectRef } from '../favorites'
import { lang, t } from '../i18n'
import { thumbnail } from '../scratch'
import { Hourglass } from './Icons'

/** 作品検索の中継（worker/）。Scratch の検索は、ほかのサイトのページから直接は呼べない */
const SEARCH_API = (
  (import.meta.env?.VITE_SEARCH_API as string | undefined) || 'https://scratchplayer-search.shinkansen-location-live.workers.dev'
).replace(/\/$/, '')

interface Page {
  items: ProjectRef[]
  more: boolean
  /** 続きを読む時の offset */
  next: number
}

async function fetchPage(query: string, offset: number, signal: AbortSignal): Promise<Page> {
  const res = await fetch(`${SEARCH_API}/search?q=${encodeURIComponent(query)}&offset=${offset}&lang=${lang}`, { signal })
  if (!res.ok) throw new Error(`search-${res.status}`)
  const data = (await res.json()) as Partial<Page>
  const items = Array.isArray(data.items) ? data.items : []
  return { items, more: data.more === true, next: typeof data.next === 'number' ? data.next : offset + items.length }
}

/**
 * 作品を探す画面。アドレスバーとメニューバーの間に出す（その間、ゲームの画面とボタンは隠す）。
 * Scratch のサイトは、ほかのサイトの中に埋め込めない（X-Frame-Options）ので、検索の結果をこのアプリの画面として並べる。
 * query が空の時は、人気の作品を出す。
 */
export function SearchPanel({ query, onOpen }: { query: string; onOpen(id: string): void }) {
  const [items, setItems] = useState<ProjectRef[]>([])
  const [more, setMore] = useState(false)
  const [state, setState] = useState<'loading' | 'done' | 'failed'>('loading')
  const abort = useRef<AbortController | null>(null)
  const next = useRef(0)
  const busy = useRef(false)
  const sentinel = useRef<HTMLDivElement | null>(null)

  const load = (offset: number) => {
    abort.current?.abort()
    const controller = new AbortController()
    abort.current = controller
    busy.current = true
    setState('loading')
    fetchPage(query, offset, controller.signal)
      .then((page) => {
        // 同じ作品が 2 度出ないようにする
        setItems((prev) => {
          const base = offset === 0 ? [] : prev
          const seen = new Set(base.map((p) => p.id))
          return [...base, ...page.items.filter((p) => !seen.has(p.id))]
        })
        next.current = page.next
        busy.current = false
        setMore(page.more)
        setState('done')
      })
      .catch((e: unknown) => {
        if (controller.signal.aborted) return
        console.error('[search]', e)
        busy.current = false
        setState('failed')
      })
  }

  // 探す言葉が変わるたびに、この部品ごと作り直される（App.tsx の key）。最初の 1 回だけ読み込む
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load(0)
    return () => abort.current?.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 一覧の終わりが近づいたら、続きを自動で読み込む（何ページでも続けて見られる）
  useEffect(() => {
    const el = sentinel.current
    if (!el || !more || state !== 'done') return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting) && !busy.current) load(next.current)
      },
      { root: el.parentElement, rootMargin: '600px' },
    )
    observer.observe(el)
    return () => observer.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [more, state, items.length])

  const siteUrl = `https://scratch.mit.edu/search/projects?q=${encodeURIComponent(query)}`

  return (
    <div className="browser">
      <h2 className="browser-title">{query ? `${t('searchResults')}: ${query}` : t('searchPopular')}</h2>
      {items.length > 0 && (
        <ul className="cards">
          {items.map((item) => (
            <li key={item.id}>
              <a
                href={`./?id=${item.id}`}
                onClick={(e) => {
                  e.preventDefault()
                  onOpen(item.id)
                }}
              >
                {item.image ? <img src={thumbnail(item.image, '360x270')} alt="" loading="lazy" decoding="async" /> : <span className="thumb-empty" />}
                <span className="row-title">{item.title || `#${item.id}`}</span>
                <span className="muted">{item.author}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
      {state === 'loading' && (
        <p className="sync-note">
          <Hourglass size={20} /> {t('searching')}
        </p>
      )}
      {state === 'done' && items.length === 0 && <p className="muted">{t('searchEmpty')}</p>}
      {state === 'done' && more && <div ref={sentinel} aria-hidden="true" />}
      {state === 'done' && more && (
        <button type="button" className="btn btn-ghost" onClick={() => load(next.current)}>
          {t('searchMore')}
        </button>
      )}
      {state === 'failed' && (
        <p className="error" role="alert">
          {t('searchFailed')}
        </p>
      )}
      {state === 'failed' && (
        <button type="button" className="btn btn-ghost" onClick={() => load(next.current)}>
          {items.length > 0 ? t('searchMore') : t('retry')}
        </button>
      )}
      <a className="browser-site" href={siteUrl} target="_blank" rel="noopener">
        {t('searchOnSite')}
      </a>
    </div>
  )
}
