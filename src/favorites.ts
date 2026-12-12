/**
 * お気に入りの一覧と、端末どうしの突き合わせ。
 * 消したものも「消した」という印（deleted）を付けて残す。そうしないと、別の端末に残っている古い一覧と
 * 突き合わせた時に、消したはずの作品が戻ってきてしまう。
 */

export interface Favorite {
  id: string
  title: string
  author: string
  image: string
  /** お気に入りに入れた時刻（並び順に使う） */
  addedAt: number
  /** 最後に入れた・消した時刻（突き合わせで、新しいほうを採る） */
  updatedAt: number
  deleted?: boolean
}

export interface ProjectRef {
  id: string
  title: string
  author: string
  image: string
}

/** 2 つの一覧を合わせる。同じ作品は、あとから変えたほうを採る */
export function mergeFavorites(a: Favorite[], b: Favorite[]): Favorite[] {
  const byId = new Map<string, Favorite>()
  for (const item of [...a, ...b]) {
    if (!item || typeof item.id !== 'string') continue
    const current = byId.get(item.id)
    if (!current || (item.updatedAt ?? 0) > (current.updatedAt ?? 0)) byId.set(item.id, item)
  }
  return [...byId.values()].sort((x, y) => y.addedAt - x.addedAt || (x.id < y.id ? -1 : 1))
}

/** 画面に出す分（消していないもの） */
export function visibleFavorites(list: Favorite[]): Favorite[] {
  return list.filter((f) => !f.deleted)
}

export function isFavorite(list: Favorite[], id: string): boolean {
  return list.some((f) => f.id === id && !f.deleted)
}

/** お気に入りに入れる。もう入っていれば外す */
export function toggleFavorite(list: Favorite[], project: ProjectRef, now: number): Favorite[] {
  const rest = list.filter((f) => f.id !== project.id)
  const item: Favorite = isFavorite(list, project.id)
    ? { ...list.find((f) => f.id === project.id)!, updatedAt: now, deleted: true }
    : { ...project, addedAt: now, updatedAt: now }
  return mergeFavorites(rest, [item])
}

export function sameFavorites(a: Favorite[], b: Favorite[]): boolean {
  if (a.length !== b.length) return false
  const key = (f: Favorite) => `${f.id}:${f.updatedAt}:${f.deleted ? 1 : 0}`
  const keys = new Set(a.map(key))
  return b.every((f) => keys.has(key(f)))
}
