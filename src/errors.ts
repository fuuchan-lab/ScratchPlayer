/** 通信できないだけの失敗か（電波がない、Google のログイン用スクリプトが届かない）。ログインを取り消す理由にはしない */
export function isNetworkError(e: unknown): boolean {
  return e instanceof TypeError || (e instanceof Error && e.message === 'google-identity-not-loaded')
}

/**
 * アプリを開いた時の無言のトークンの取り直しが、ユーザーの操作がないために失敗したか。
 * ブラウザは操作から離れたポップアップを止める（popup_failed_to_open）。ポップアップが開いても、
 * Google が操作を求めて閉じた・止まった場合も同じ扱いにする。次のタップで取り直せば済むので、ログアウトしない。
 */
export function needsUserGesture(e: unknown): boolean {
  if (!(e instanceof Error)) return false
  return [
    'popup_failed_to_open',
    'popup_closed',
    'login_timeout',
    'interaction_required',
    'login_required',
    'consent_required',
  ].includes(e.message)
}
