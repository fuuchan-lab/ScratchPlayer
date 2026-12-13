# S-Player for Scratch Android（Play Store 用 TWA パッケージ・有償）

パッケージ名 `net.doitmyself.scratchplayer`。ほかのアプリと同じく、Bubblewrap で作る Trusted Web Activity。
アプリ本体は https://scratch.doitmyself.net/ の PWA で、サイトを更新すれば、アプリの中身も自動で新しくなる（Play への再提出は不要）。

アプリの中では広告を出さない（`src/adsense.ts` の `isAndroidApp()`。TWA は最初の読み込みの referrer が `android-app://` になる）。

## 手順（自分の PowerShell で。パスワードは画面で直接入力する）

先に、https://scratch.doitmyself.net/ が開ける状態になっていること（アイコンと manifest をサイトから取るため）。

1. **署名鍵を作る**（初回だけ）
   ```powershell
   powershell -ExecutionPolicy Bypass -File C:\Users\user\ScratchPlayer\android\make-keystore.ps1
   ```
   パスワードを 2 回入力すると、キーストアができ、**SHA-256** が表示される。
2. **サイトとの紐づけに SHA-256 を足す**（assetlinks.json）
   ```powershell
   cd C:\Users\user\ScratchPlayer
   node scripts/add-assetlinks.mjs net.doitmyself.scratchplayer <表示された SHA-256>
   git diff public/.well-known/assetlinks.json     # 差分を確かめてから、コミット・公開する
   ```
3. **AAB を作る**
   ```powershell
   powershell -ExecutionPolicy Bypass -File C:\Users\user\ScratchPlayer\android\build.ps1
   ```
   初回は、`twa-manifest.json` から Android のプロジェクト一式（`app/`・`gradlew` など）がこのフォルダーに作られる。
   できるもの: `app-release-bundle.aab`（Play Console にアップロード）、`app-release-signed.apk`（実機テスト用）。
4. **Play Console にアップロード**（クローズドテスト）。価格は、アプリを作る時に「有料」を選ぶ（あとから無料→有料には変えられない）。
5. **アプリ署名鍵の SHA-256 を足す**: Play Console の「アプリの完全性」→「アプリの署名」にある「アプリ署名鍵の証明書」の SHA-256 を、2 と同じコマンドで足して、公開する。これがないと、アプリの上にアドレスバーが出る。

## 署名鍵
- ファイル: `C:\Users\user\.bubblewrap\keys\scratchplayer-upload.keystore`（別名 `scratchplayer`）。**Git に入れない**（`.gitignore` の `*.keystore`）。
- **紛失するとアップデートを出せなくなる。** キーストアを別の場所にもバックアップし、パスワードはパスワード管理ツールなどに控える。
- パスワードは、どのファイル・スクリプト・ログにも書かない。

## 新しい版を出す時
`twa-manifest.json` の `appVersionCode` を 1 つ増やして（`appVersionName` は自由）、`build.ps1` を実行する。

## Play Store 掲載用
掲載文は `store/listing.md`（日本語・英語）。プライバシーポリシーは https://scratch.doitmyself.net/privacy.html 。

## 公開までの流れ（個人の開発者アカウント）
1. Play Console でアプリを作成し、`app-release-bundle.aab` を「クローズドテスト」に上げる
2. 2023年11月以降に作った個人アカウントは、製品版の前に **12 人以上のテスターで 14 日間** のクローズドテストが必要
3. アプリ署名鍵の SHA-256 を `assetlinks.json` に足して公開する
4. 期間が過ぎたら、製品版の申請をする
