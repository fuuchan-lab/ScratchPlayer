# スクラッチプレーヤー ScratchPlayer

縦持ちのスマホで Scratch の作品を遊ぶ、非公式のプレーヤー（PWA）。https://scratch.doitmyself.net/ ・ GitHub: fuuchan-lab/ScratchPlayer（public）

## 決まっていること（ユーザーの指示）

- 画面は 1 つ。上から: アドレスバー → ステージ（ベゼル付き）→ ボタン（下半分）→ 広告 → メニューバー。見た目は「ゲームボーイみたいな感じ」（携帯ゲーム機の筐体。任天堂のロゴ・名前・配色そのものは使わない）
- アドレスバー: 10 桁のプロジェクト番号を入れ終えるか、作品の URL を貼り付けると、そのまま読み込む（短い番号は → ボタン）
- 下半分のボタン: 十字キー、A・B、スペース、マウス左・右、そのほかのキー
- 色はゲームボーイ風: 本体（背景）は灰色、A・B は赤。端末のライト / ダークに関わらず同じ（パネルとメニューバーだけ端末に合わせる）
- メニューバー（一番下）: スタート（緑の旗）、ストップ（赤い八角形）、音（スピーカー。切っている時は斜線）、お気に入り（ハート）、設定（歯車）。上の右に歯車は置かない
- 画面の大きさは固定（拡大させない）。入力欄は 16px 以上にする（小さいと iPhone が拡大して戻らなくなる。作品の「聞いて待つ」の欄も `.stage input` で 16px にしている）
- ボタンは作品ごとに足せて、場所も動かせる（設定 →「ボタンを追加・移動する」）。端末に保存し、ログイン中はドライブの `buttons.json` と合わせる（`useProjectConfig`）
- Google ログイン（ほかのアプリと同じ GIS トークン方式、LeadLog と同じ OAuth クライアント）で、お気に入りを利用者のドライブの `ScratchPlayer` フォルダーに保存。ドライブとの通信中は砂時計
- 広告: メニューバーの上に 320x50 の AdSense。ホワイトリストのアカウント（`src/adsOff.ts`、ハッシュ）と Android アプリ（TWA、有償）の中では出さない。`src/adsense.ts` の `ADSENSE_SLOT` が空の間は出ない
- 日本語・英語の両対応（`src/i18n.ts`）。プライバシーポリシーは `public/privacy.html`（日英）
- Android は Play Store で有償アプリとして出す（`android/`、パッケージ net.doitmyself.scratchplayer）

## 作り

- React + TypeScript + Vite + vite-plugin-pwa、oxlint、node --test（雛形は C:\Users\user\OceanLog）
- 実行は TurboWarp scaffolding。**ページに 1 つしか置けない**ので、別の作品へは `location.href = ./?id=番号` でページごと移る
- キーの割り当ては `src/keys.ts`（作品の project.json を読んで決める。テストあり）。お気に入りの突き合わせは `src/favorites.ts`（消した印を残す。テストあり）
- 画面の確認は、スマホの大きさのヘッドレス Chrome で実際の作品を読み込んで行う（例: 10128407、60917032）
