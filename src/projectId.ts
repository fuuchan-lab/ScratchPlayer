/**
 * 入力欄の文字からプロジェクト番号を取り出す。
 * 番号そのもの、Scratch の URL（https://scratch.mit.edu/projects/123/ など）、TurboWarp の URL のどれでもよい。
 * 取り出せない時は null。
 */
export function parseProjectId(input: string): string | null {
  // 全角数字で入れても通す
  const text = input.trim().replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
  if (/^\d{1,12}$/.test(text)) return text
  const inUrl = /(?:projects\/|turbowarp\.org\/|[?&#]id=|^#)(\d{1,12})(?!\d)/.exec(text)
  return inUrl ? inUrl[1] : null
}
