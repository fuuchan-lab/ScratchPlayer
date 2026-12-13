/** 日本語・英語の切り替え。切り替えたらページを読み直す（画面が少ないので、それで十分） */

const ja = {
  appName: 'スクラッチプレーヤー',
  addrLabel: 'プロジェクト番号 または URL',
  addrPlaceholder: '番号（10 桁）または URL',
  go: '読み込む',
  search: 'Scratch で作品を探す',
  favToggle: 'お気に入りに入れる・外す',
  favTitle: 'お気に入り（タップで切り替え）',
  badId: '番号を読み取れませんでした。プロジェクト番号か、作品のページの URL を入れてください。',
  welcome: '上の欄に、プロジェクト番号か作品の URL を入れると遊べます',
  welcomeHint: '番号は、作品ページの URL「scratch.mit.edu/projects/●●●」の ●●● です。10 桁の番号を入れ終えるか、URL を貼り付けると、そのまま読み込みます。',
  loadingEngine: '準備しています…',
  loadingProject: '作品を読み込んでいます…',
  loadingAssets: '絵と音を読み込んでいます…',
  tapToStart: 'タップしてスタート',
  errNotFound: '作品が見つかりません。共有されていないか、番号が違うようです。',
  errNetwork: '読み込めませんでした。通信の状態を確かめて、もう一度試してください。',
  retry: 'もう一度',
  navStart: 'スタート',
  navStop: 'ストップ',
  navSoundOn: '音 オン',
  navSoundOff: '音 オフ',
  navFavorites: 'お気に入り',
  navSettings: '設定',
  trackpad: 'マウス',
  mouseLeft: 'マウス左',
  mouseRight: 'マウス右',
  close: '閉じる',
  by: '作者',
  instructions: '使い方',
  notes: 'メモとクレジット',
  openOnScratch: 'Scratch で作品ページを開く',
  share: 'このプレーヤーのリンクを共有',
  copied: 'リンクをコピーしました',
  favAdd: 'この作品をお気に入りに入れる',
  favRemove: 'この作品をお気に入りから外す',
  favEmpty: 'お気に入りはまだありません。作品を開いて、題名の横のハートを押すと入ります。いくつでも入れられます。',
  favRemoveOne: 'お気に入りから外す',
  recent: '最近遊んだ作品',
  historyRemove: '履歴から消す',
  loginLead: 'Google でログインすると、お気に入りが自分の Google ドライブに保存され、ほかの端末でも同じ一覧を使えます。',
  login: 'Google でログイン',
  connecting: '接続しています…',
  loginFailed: 'ログインできませんでした。もう一度試してください。',
  logout: 'ログアウト',
  account: 'Google アカウント',
  savedToDrive: 'お気に入りは Google ドライブの「ScratchPlayer」フォルダーに保存されます。',
  saving: 'ドライブに保存しています…',
  syncFailed: 'ドライブに保存できませんでした。通信が戻ったら、次の変更の時にもう一度保存します。',
  settings: '設定',
  play: '遊び方の設定',
  vibrate: 'ボタンを押した時に振動',
  fps60: '60 fps（なめらか。作品によっては速くなる）',
  interpolation: '動きの補間',
  hqPen: 'ペンを高画質に',
  buttons: 'この作品のボタン',
  buttonsHint: '空欄なら、作品が使っているキーから自動で決めます。',
  padMode: '十字キー',
  padAuto: '自動',
  padArrows: '矢印キー',
  padWasd: 'WASD',
  keyA: 'A（赤）のキー',
  keyB: 'B（黄）のキー',
  keyC: 'C（青）のキー',
  keyD: 'D（緑）のキー',
  keyHint: '自動',
  keyNote: '1 文字（例: z）か、space / enter を入れます。',
  editButtons: 'ボタンを追加・移動する',
  buttonsLoginHint: 'この端末に保存されます。Google でログインすると、ドライブに保存され、ほかの端末でも同じ配置になります。',
  buttonsSynced: 'ボタンの設定は Google ドライブに保存され、ほかの端末でも同じ配置になります。',
  addKey: '追加',
  addKeyHint: '足すキー 例: x',
  resetButtons: '元に戻す',
  done: '完了',
  removeButton: 'このボタンを消す',
  language: '言語',
  about: 'このアプリについて',
  disclaimer:
    'スクラッチプレーヤーは非公式のプレーヤーです。Scratch は Scratch 財団の商標で、このアプリは Scratch 財団・MIT とは関係ありません。作品の権利はそれぞれの作者にあります。実行には TurboWarp の scaffolding を使っています。',
  privacy:
    '履歴と設定はこの端末の中に保存されます。お気に入りとボタンの設定は、ログインした時だけ、自分の Google ドライブに保存されます。作者のサーバーには何も送られません。',
  privacyPolicy: 'プライバシーポリシー',
  source: 'ソースコード',
}

const en: typeof ja = {
  appName: 'ScratchPlayer',
  addrLabel: 'Project ID or URL',
  addrPlaceholder: 'ID (10 digits) or URL',
  go: 'Load',
  search: 'Search projects on Scratch',
  favToggle: 'Add to or remove from favorites',
  favTitle: 'Favorites (tap to switch)',
  badId: 'Could not read a project ID. Enter the number or the URL of the project page.',
  welcome: 'Enter a project ID or URL above to play',
  welcomeHint: 'The ID is the number in the project page URL: scratch.mit.edu/projects/●●●. It loads as soon as you finish a 10-digit ID or paste a URL.',
  loadingEngine: 'Getting ready…',
  loadingProject: 'Loading the project…',
  loadingAssets: 'Loading images and sounds…',
  tapToStart: 'Tap to start',
  errNotFound: 'Project not found. It may be unshared, or the ID may be wrong.',
  errNetwork: 'Could not load. Check your connection and try again.',
  retry: 'Retry',
  navStart: 'Start',
  navStop: 'Stop',
  navSoundOn: 'Sound on',
  navSoundOff: 'Sound off',
  navFavorites: 'Favorites',
  navSettings: 'Settings',
  trackpad: 'Mouse',
  mouseLeft: 'Mouse L',
  mouseRight: 'Mouse R',
  close: 'Close',
  by: 'by',
  instructions: 'Instructions',
  notes: 'Notes and credits',
  openOnScratch: 'Open the project page on Scratch',
  share: 'Share a link to this player',
  copied: 'Link copied',
  favAdd: 'Add this project to favorites',
  favRemove: 'Remove this project from favorites',
  favEmpty: 'No favorites yet. Open a project and tap the heart next to its title. You can add as many as you like.',
  favRemoveOne: 'Remove from favorites',
  recent: 'Recently played',
  historyRemove: 'Remove from history',
  loginLead: 'Sign in with Google to save your favorites to your own Google Drive and use the same list on other devices.',
  login: 'Sign in with Google',
  connecting: 'Connecting…',
  loginFailed: 'Could not sign in. Please try again.',
  logout: 'Sign out',
  account: 'Google account',
  savedToDrive: 'Favorites are saved in the "ScratchPlayer" folder of your Google Drive.',
  saving: 'Saving to Drive…',
  syncFailed: 'Could not save to Drive. It will be saved again with your next change once you are back online.',
  settings: 'Settings',
  play: 'Playback',
  vibrate: 'Vibrate on button press',
  fps60: '60 fps (smoother; some projects run faster)',
  interpolation: 'Motion interpolation',
  hqPen: 'High quality pen',
  buttons: 'Buttons for this project',
  buttonsHint: 'Leave blank to choose automatically from the keys the project uses.',
  padMode: 'D-pad',
  padAuto: 'Auto',
  padArrows: 'Arrow keys',
  padWasd: 'WASD',
  keyA: 'Key for A (red)',
  keyB: 'Key for B (yellow)',
  keyC: 'Key for C (blue)',
  keyD: 'Key for D (green)',
  keyHint: 'Auto',
  keyNote: 'Enter one character (e.g. z), or space / enter.',
  editButtons: 'Add and move buttons',
  buttonsLoginHint: 'Saved on this device. Sign in with Google to save it to Drive and get the same layout on your other devices.',
  buttonsSynced: 'Button settings are saved to Google Drive, so your other devices get the same layout.',
  addKey: 'Add',
  addKeyHint: 'Key to add, e.g. x',
  resetButtons: 'Reset',
  done: 'Done',
  removeButton: 'Remove this button',
  language: 'Language',
  about: 'About',
  disclaimer:
    'ScratchPlayer is an unofficial player. Scratch is a trademark of the Scratch Foundation; this app is not affiliated with the Scratch Foundation or MIT. Projects belong to their authors. Powered by TurboWarp scaffolding.',
  privacy:
    'History and settings are stored on this device. Favorites and button settings are saved to your own Google Drive only when you sign in. Nothing is sent to the author of this app.',
  privacyPolicy: 'Privacy policy',
  source: 'Source code',
}

export type Lang = 'ja' | 'en'
const LANG_KEY = 'scratchplayer:lang'

function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(LANG_KEY)
    if (saved === 'ja' || saved === 'en') return saved
  } catch {
    // 下の既定に進む
  }
  return navigator.language.startsWith('ja') ? 'ja' : 'en'
}

export const lang: Lang = initialLang()
document.documentElement.lang = lang

const messages = lang === 'ja' ? ja : en

export function t(key: keyof typeof ja): string {
  return messages[key]
}

export function setLang(next: Lang) {
  if (next === lang) return
  try {
    localStorage.setItem(LANG_KEY, next)
  } catch {
    // 保存できない時は切り替わらないだけ
  }
  location.reload()
}
