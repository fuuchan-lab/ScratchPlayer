# S-Player for Scratch（旧名 スクラッチプレーヤー ScratchPlayer）

縦持ちのスマホで Scratch の作品を遊ぶ、非公式のプレーヤー（PWA）。https://scratch.doitmyself.net/ ・ GitHub: fuuchan-lab/ScratchPlayer（public）

## 決まっていること（ユーザーの指示）

- 名前は「S-Player」（正式には「S-Player for Scratch」。ストアの題名・PWA の name はこちら、ホーム画面の短い名前は S-Player）。日英で同じ。「ScratchPlayer」「スクラッチプレーヤー」は画面に出さない。変えないもの: リポジトリ名、ドメイン、パッケージ名 net.doitmyself.scratchplayer、端末の保存キー `scratchplayer:*`、ドライブのフォルダー名 `ScratchPlayer`（変えると保存済みのお気に入りが見えなくなる）、中継の名前

- 画面は 1 つ。上から: アドレスバー → ステージ（ベゼル付き）→ ボタン（下半分）→ 広告 → メニューバー。見た目は「ゲームボーイみたいな感じ」（携帯ゲーム機の筐体。任天堂のロゴ・名前・配色そのものは使わない）
- アドレスバー: 10 桁のプロジェクト番号を入れ終えるか、作品の URL を貼り付けると、そのまま読み込む（短い番号は → ボタン）
- 下半分のボタン: 十字キー、マウスパッド（十字キーと 4 ボタンの間。なぞるとポインターが動き、軽くタップでクリック）、A・B・C・D（ひし形。右 A、下 B、上 C、左 D）、スペース、マウス左・右、そのほかのキー
- 色はゲームボーイ風: 本体（背景）は灰色。A〜D のボタンはスーパーファミコン風の 4 色（A 赤、B 黄、C 青、D 緑）。端末のライト / ダークに関わらず同じ（パネルとメニューバーだけ端末に合わせる）
- メニューバー（一番下）: スタート（緑の旗）、ストップ（赤い八角形）、音（スピーカー。切っている時は斜線）、お気に入り（ハート）、設定（歯車）。上の右に歯車は置かない
- 画面の大きさは固定（拡大させない）。入力欄は 16px 以上にする（小さいと iPhone が拡大して戻らなくなる。作品の「聞いて待つ」の欄も `.stage input` で 16px にしている）
- アドレスバーの左に虫眼鏡。押すと、アドレスバーとメニューバーの間が作品を探す画面になる（ゲームの画面とボタンは隠す。アドレスバーは探す言葉の欄になる。結果をタップすると読み込む）。開いた時に作品を止める。探す欄には自動でフォーカスしない（文字のキーボードは欄をタップした時だけ出し、検索したら閉じる）。結果は下までスクロールすると続きを自動で読み込む（40 件ずつ、Scratch の上限の 1 万件まで）。Scratch のサイトは iframe に入れられない（X-Frame-Options）ので、検索の結果を自前で並べる。検索 API はほかのサイトから呼べないので、中継 `worker/`（Cloudflare Workers `scratchplayer-search`、`cd worker && npx wrangler deploy`。手元で試す時は `node worker/dev-server.mjs` と `VITE_SEARCH_API=http://localhost:8789`）を通す
- お気に入りはいくつでも入れられる。題名の左のハートを 1 回押すと、今の作品を入れる・外す。メニューの「お気に入り」は全画面の一覧（ゲームの画面もボタンも出さない）で、カードをタップすると切り替わる
- だんまりにしない: 長く裏に置いた後（3 時間以上）に戻った時、描画（WebGL）を端末に取り上げられた時、スタート・ストップを押しても実行部品が進まない時は、ページを読み直す（`reloadOnce`。同じ作品が開く）
- ボタンは作品ごとに足せて、場所も動かせる（設定 →「ボタンを追加・移動する」）。端末に保存し、ログイン中はドライブの `buttons.json` と合わせる（`useProjectConfig`）
- Google ログイン（ほかのアプリと同じ GIS トークン方式、LeadLog と同じ OAuth クライアント）で、お気に入りを利用者のドライブの `ScratchPlayer` フォルダーに保存。ドライブとの通信中は砂時計
- 広告: メニューバーの上に 320x50 の AdSense。ホワイトリストのアカウント（`src/adsOff.ts`、ハッシュ）と Android アプリ（TWA、有償）の中では出さない。広告ユニットは「S-Player」（`src/adsense.ts` の `ADSENSE_SLOT`。空にすると出ない）。届かない時は枠ごと消す
- 日本語・英語の両対応（`src/i18n.ts`）。プライバシーポリシーは `public/privacy.html`（日英）
- Android は Play Store で有償アプリとして出す（`android/`、パッケージ net.doitmyself.scratchplayer）

## 作り

- React + TypeScript + Vite + vite-plugin-pwa、oxlint、node --test（雛形は C:\Users\user\OceanLog）
- 実行は TurboWarp scaffolding。**ページに 1 つしか置けない**ので、別の作品へは `location.href = ./?id=番号` でページごと移る
- キーの割り当ては `src/keys.ts`（作品の project.json を読んで決める。テストあり）。お気に入りの突き合わせは `src/favorites.ts`（消した印を残す。テストあり）
- 画面の確認は、スマホの大きさのヘッドレス Chrome で実際の作品を読み込んで行う（例: 10128407、60917032）
