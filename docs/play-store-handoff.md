# S-Player for Scratch: Play Store 公開の引き継ぎ（2026-12-13 時点）

別のセッションの Claude に、ここまでの状況を伝えるための指示書です。そのまま渡してください。

---

## このアプリについて

- 名前: **S-Player for Scratch**（短い名前は S-Player）。以前の名前「スクラッチプレーヤー / ScratchPlayer」は使わない。
- 中身: Scratch の作品を縦持ちのスマホで遊ぶ、非公式のプレーヤー。ウェブ版は https://scratch.doitmyself.net/ で公開中。
- Android 版は、ウェブ版を包んだアプリ（TWA）。Play Store で **有料アプリ** として出す。アプリの中に広告はない。
- パッケージ名: `net.doitmyself.scratchplayer`（名前を変えた後も、これは変えない）
- 版: 1.0.0（バージョンコード 1）
- ソース: https://github.com/fuuchan-lab/ScratchPlayer （手元は `C:\Users\user\ScratchPlayer`）

## ここまでに終わっていること

- 署名済みのパッケージができている。
  - Play Console にアップロードするファイル: `C:\Users\user\ScratchPlayer\android\app-release-bundle.aab`（約 2 MB）
  - 実機で試す用: `C:\Users\user\ScratchPlayer\android\app-release-signed.apk`
- アップロード鍵の SHA-256 は、サイトに登録して公開済み（https://scratch.doitmyself.net/.well-known/assetlinks.json ）。
  `21:3E:7C:C4:CC:D3:A0:7E:51:22:31:14:71:55:F1:8B:FC:FB:58:F4:6E:27:48:46:7F:AF:63:42:F9:21:DB:84`
- 掲載文（日英）と Play Console の質問への答えの案: `C:\Users\user\ScratchPlayer\android\store\listing.md`
  （GitHub では https://github.com/fuuchan-lab/ScratchPlayer/blob/main/android/store/listing.md ）
- 画像: `C:\Users\user\ScratchPlayer\android\store\` にある。
  - アイコン `icon-512.png`
  - フィーチャーグラフィック `feature-graphic-ja-1024x500.png` / `feature-graphic-en-1024x500.png`（新しい名前で作り直し済み）
  - スクリーンショット `screenshot-ja-1〜4` / `screenshot-en-1〜4`（1170×2340）
- プライバシーポリシー: https://scratch.doitmyself.net/privacy.html （日英、新しい名前に変更済み）

## まだ終わっていないこと

1. Play Console でアプリを作る。
2. 掲載文・画像・質問票（広告、対象年齢、レーティング、データ セーフティ）を入れる。
3. AAB をアップロードする。
4. アップロードの後、Play Console の「アプリの署名」に出る **アプリ署名鍵の SHA-256** を、ユーザーに伝える。
   これをサイトに追加で登録しないと、ストアから入れたアプリの上にブラウザーのアドレスバーが出る。登録は、ソースを扱っている側のセッションが行う（`node scripts/add-assetlinks.mjs net.doitmyself.scratchplayer <SHA-256>` → コミット → 公開）。
5. 価格を決めて、審査に出す。

## Play Console で入れる内容（要点）

細かい文面は `listing.md` を使う。画面の説明を読んで、合わない時はユーザーに聞く。

- アプリ名: S-Player for Scratch
- 既定の言語: 日本語（英語の掲載文も足す）
- アプリの種類: アプリ（ゲームではない）／ カテゴリ: エンタメ
- **有料**。作る時に選ぶ。無料で作ると、後から有料に変えられない。
- 広告: なし
- アプリのアクセス権: すべての機能がログインなしで使える
- 対象年齢: 13 歳以上だけ（12 歳以下を含めると、ファミリー ポリシーの対象になる）
- レーティングの質問票: アプリ自体に暴力・性的な内容はない。「ほかの利用者が作ったコンテンツを表示する」には「はい」
- データ セーフティ: 収集するのは、Google ログインをした場合の名前とプロフィール写真だけ。メールアドレスは取得しない。開発者のサーバーには何も保存しない。通信は暗号化。
- プライバシーポリシーの URL: https://scratch.doitmyself.net/privacy.html

## 守ること

- ログインの ID・パスワード・二段階認証・本人確認は、**ユーザー本人が入力する**。その画面が出たら止まって頼む。
- 支払い・請求・銀行口座・税務情報の画面は操作しない。必要になったら、ユーザーに任せる。
- **価格の決定と、審査への提出（公開）のボタンは、押す前にユーザーに確認する。**
- 鍵のファイル（`C:\Users\user\.bubblewrap\keys\` の中）と、そのパスワードには触れない。パスワードをファイルやログに書かない。
- ここに書いた項目のほかは、変えない・消さない。画面が説明と違って確信が持てない時は、推測で進めずユーザーに聞く。
- ユーザーのメールアドレスを、外部のサービスの入力欄に勝手に入れない（連絡先の欄などは、ユーザーに聞く）。

## ユーザーの判断がまだのもの

- 価格
- スクリーンショットの撮り直し。今の 8 枚は名前を変える前に撮ったもので、古い名前が写っている可能性があり、後から足した検索（虫眼鏡）とお気に入りのハートが入っていない。
- アイコンのネコのシルエット。名前は「S-Player for Scratch」で問題ないと確認済みだが、アイコンは別に確認していない。
- スクリーンショットに写っている作品は「Appel」（griffpatch 作）。差し替えるかどうか。

## ストアとは別に残っている作業（参考）

- Google ログイン用に、OAuth クライアントの「承認済みの JavaScript 生成元」へ `https://scratch.doitmyself.net` を足す（手順は `docs/google-setup.md`）。
- ウェブ版の広告ユニットの ID（AdSense）。Android 版には関係しない。
