# S-Player for Scratch（旧名 スクラッチプレーヤー ScratchPlayer）

Scratch の作品を、**縦持ちのスマホ**で遊ぶための非公式プレーヤー（PWA）。
https://scratch.doitmyself.net/

- 上のアドレスバーに、プロジェクト番号（10 桁を入れ終えると自動で読み込み）か、作品の URL（貼り付けると自動で読み込み）を入れる
- 携帯ゲーム機のような配置: 上に画面、下に十字キー・A/B/C/D ボタン・スペース・マウス左/右
  - 作品が使っているキーを調べて、十字キー（矢印 / WASD）と A〜D の割り当てを自動で決める。残りのキーは小さいボタンで並ぶ。設定で作品ごとに変えられる
  - マウスのボタンは、ステージに最後に触れた場所を押す（ステージを直接タップしてもクリックになる）
- 一番下のメニューバー: スタート（緑の旗）・ストップ・お気に入り・設定
- お気に入りは端末に保存。Google でログインすると、自分の Google ドライブ（`ScratchPlayer/favorites.json`）に保存され、ほかの端末と同じ一覧になる
- 日本語・英語（端末の言語で自動。設定で切り替え）、ライト / ダーク（端末の設定に従う）
- `?id=番号` を付けた URL で、作品を直接開ける

It is an unofficial, portrait-first web player for Scratch projects: type a project ID or paste a project URL, and play with an on-screen D-pad, A/B/C/D buttons, space and mouse buttons. English UI is included.

## 開発

```bash
npm install
npm run dev      # 開発サーバー
npm test         # node --test
npm run lint     # oxlint
npm run build    # dist/ に出力
```

`main` に push すると、GitHub Actions が GitHub Pages に公開する。

## 仕組み

- 実行: [TurboWarp scaffolding](https://github.com/TurboWarp/scaffolding)（MPL-2.0）。ビルド済みの 1 ファイルを `public/vendor/` にコピーして `<script>` で読む（`scripts/copy-vendor.mjs`）
- 作品の取得: 題名とデータ取得用のトークンは、TurboWarp が開発者向けに案内している中継 `trampoline.turbowarp.org` から（Scratch の API は、ほかのサイトから直接呼べないため）。作品のデータと絵・音は Scratch のサーバーから
- 実行部品はページに 1 つしか置けないので、別の作品へは、ページを読み直して移る（`?id=`）
- 作品の検索: Scratch の検索 API は、ほかのサイトから直接呼べないので、Cloudflare Workers の中継（`worker/`）を通す。`cd worker && npx wrangler deploy`
- 保存先の使い分け:
  - 端末（localStorage）: すべての元。お気に入り・ボタン・履歴・設定・クラウド変数。通信がなくても使える
  - Google ドライブ（利用者のもの）: 端末どうしで合わせたい、お気に入りとボタンだけ。ログイン中だけ使う
  - 中継サーバー（`worker/`）: 作品の検索だけ。利用者の情報は送らない・保存しない
- Android アプリ（Play Store、TWA）は `android/README.md`

## おことわり

Scratch は Scratch 財団の商標です。このアプリは Scratch 財団・MIT とは関係のない非公式のものです。作品の権利は、それぞれの作者にあります。
