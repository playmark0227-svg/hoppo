# AGENTS.md

AI コーディングエージェント向けの作業ルール。作業前に最後まで読む。人間向けの説明は `README.md`。
Claude Code は `CLAUDE.md`、Gemini CLI は `GEMINI.md` しか自動で読まないので、直下のそれらには `@AGENTS.md` の 1 行だけを書いて本書を読み込ませている。ルールは本書だけに書き、`CLAUDE.md` / `GEMINI.md` に足さない。

## 0. まずこれだけ

1. `npm ci && npm ci --prefix functions` → `npm test` と `node scripts/check-secrets.cjs`（全件 pass が正常）。
2. 作業ブランチで変更して PR を作る。`main` には push しない（`main` はそのまま本番に公開されると考えられる）。
3. 禁止事項に当たる作業、判断できない点、オーナーにしかできない作業（デプロイ、IAM、LINE、本番での確認）は実行せず、PR 本文の「オーナーへの依頼」欄か最終報告に書く。本書の「オーナーに伝える」はこれを指す。

絶対にしないこと（詳細は §5）: `--project demo-hoppo` なしの firebase CLI（`.firebaserc` の default は本番）／`firebase deploy` などの本番操作／`js/cloud-config.js` の編集・コミット／配信ファイルを変えてキャッシュ番号（§5.5）を上げ忘れる／テストや CI を緩めて通す。

## 1. このリポジトリについて

- 北方領土（択捉・国後・色丹・歯舞）を学ぶ PWA。クイズ、スタンプ、ポイント、ランキング、フォロー/DM。運営は ViFight。
- フロント: ビルド工程のない素の JS。GitHub Pages（`hoppo-status.vifight.com`）がコミット済みファイルをそのまま配信する。
- バックエンド: Firebase（Auth / Firestore / Cloud Functions v2 `asia-northeast1`・nodejs22 / App Check）と LINE LIFF。
- 本番プロジェクト `hoppo-status-vifight` で実ユーザー向けに試験公開中。staging はない。

## 2. 最初に読むもの

| 作業内容 | ファイル |
|---|---|
| 本番の状態と未完了の項目（中のデプロイ・CLI 手順はオーナー用。実行しない） | `PRODUCTION.md` |
| セキュリティ上の制御 | `SECURITY.md` |
| 管理画面（`#admin`）、QR 発行、管理者権限 | `docs/CONTENT-ADMIN.md` |
| クイズの出典ポリシー | `docs/QUIZ_SOURCES.md` |
| CI | `.github/workflows/test.yml`、`scripts/verify.cjs` |

- `README.md` の「開発」「検証」は古い。テストは §4 を使い、`node tests/browser.cjs` は実行しない（CI 対象外で、`docs/qa-production/` を上書きする）。
- `SECURITY.md` / `PRODUCTION.md` の数値や状態（関数数、テスト数、「npm audit 0 件」など）は当時の値。現在は callable 16 個、functions の audit は失敗中。
- `docs/RELEASE-CHECK.md`（v43 の記録）と `docs/` の .docx・.xlsx・`build-*`・`capture-screenshots.js`・`screenshots/`（旧仕様）は、依頼がなければ触らない。

## 3. ディレクトリ構成

【生成物】は手で編集しない（`←` の右が再生成の方法）。

```
index.html          単一ページ。CSP の meta、全ページの <section data-page>、<script defer> の並び
js/app.js           起動とハッシュルーティング（最後に読み込む）。js/cloud.js は認証・App Check・Cloud.call()・LINE
js/cloud-config.js  本番の公開 Web 設定。秘密情報ではない。編集禁止
js/vendor/{firebase,liff,jsqr,admin-tools}.js  【生成物】← npm run build（元は client/*-entry.js）
functions/index.cjs 16 個の callable と callable() ラッパー
functions/catalog.json, content-seed.json  【生成物】← npm run sync:quizzes（元は js/data.js + js/quiz-extra.js）
firebase.json       エミュレータ: auth 9099 / firestore 8080 / functions 5001（firebase.qa.json は firestore 18080）
.firebaserc         default は本番 hoppo-status-vifight。CNAME（hoppo-status.vifight.com）は変更禁止
assets/images/icon-source.png  アイコンの元（手で編集してよい）
assets/images/icon-{192,512,maskable-512}.png, assets/line/profile-icon.png  【生成物】← node scripts/render-app-icons.cjs
assets/line/richmenu.png  【生成物】← node scripts/render-line-richmenu.cjs（icon-512.png を埋め込む）
package-lock.json   【生成物】← npm install（functions/package-lock.json は npm install --prefix functions）
docs/qa-production/ QA スクリーンショット。ブラウザテストで上書きされる
```

## 4. セットアップと主なコマンド

前提: Node 22、エミュレータを使うテストは Java 21 以上、静的サーバーに python3。firebase CLI はグローバル導入もログインも不要（devDependencies の `firebase-tools` を `npx` で使う）。`npm ci --prefix functions` は必須（unit テストが `functions/node_modules` を読む）。

- `npm ci` の EBADENGINE 警告（firebase@13 の依存の `@firebase/*` と `@firebase/rules-unit-testing@6` が node>=24.12.0 を要求）は既知。Node 22 で build もテストも通る。
- vendor をビルドするときは `npm ci --ignore-scripts` で入れた依存を使わない（`js/vendor/firebase.js` が変わる）。`FIREBASE_WEBAPP_CONFIG` を設定したまま `npm ci` / `npm install` しない（値が公開バンドルに入る）。

| コマンド | 必要 | 期待される結果 |
|---|---|---|
| `npm run build`（`js/vendor/*.js` を再生成） | — | `git diff --exit-code -- js/vendor` が空 |
| `npm test`（`catalog.cjs --check` と unit 9 ファイル） | — | 全件 pass |
| `node scripts/check-secrets.cjs`（直下で実行） | — | pass（範囲は §5.4） |
| `npm audit --omit=dev --prefix functions --audit-level=moderate` | — | 既知の失敗（11 件）。自分の変更のせいではない |
| `npm run test:rules` / `npm run test:integration` | Java | 全件 pass |
| `verify.cjs`（下記。CI と同じ全体テスト） | Java、Chromium | 全件 pass |

```sh
# 管理画面の結合テスト（npm script なし。test:integration には含まれない）
npx firebase emulators:exec --project demo-hoppo --only auth,firestore,functions 'node --test tests/admin-integration.test.cjs'

# CI と同じ全体テスト（直下で実行）
npm run build && npm test
npx playwright install --with-deps chromium
python3 -m http.server 8776 --bind 127.0.0.1 &      # 8776 はテストに直書き
npx firebase emulators:exec --project demo-hoppo --only auth,firestore,functions 'node scripts/verify.cjs'
#   8080 が使用中なら --config firebase.qa.json を付ける
git checkout -- docs/qa-production                   # スクリーンショット更新が目的でなければ戻す
```

- 本番設定のままでは localhost からログインできない（App Check のサイトキーと Functions の Origin/CORS 検査 `S.ORIGINS` が本番ドメインしか許可しない）。見た目だけなら `js/cloud-config.js` は編集せず、`tests/quiz-browser.cjs` と同じく `page.route('**/js/cloud-config.js*', ...)` で `{ enabled: false }` を返す。認証やデータの流れは `tests/browser-cloud.cjs` の方式（route でエミュレータ用設定を注入し、CSP を外す）を使う。
- エミュレータが作る `functions/.env.local` と `firestore-debug.log` は gitignore 済み。

## 5. 絶対に守ること

### 5.1 本番環境と LINE に触らない

- firebase CLI には必ず `--project demo-hoppo` を付ける。
- `firebase deploy` / `login` / `use`、`gcloud auth ...`（ADC の作成を含む）を実行しない。例外は、オーナー本人がそのセッションで対象（例: `--only firestore:rules`）とプロジェクトを名指しして指示した場合だけ。それ以外は必要なコマンドをオーナーに伝える。
- CLI がログイン済みの端末では、`--project` なしの CLI や `scripts/cloud-admin.cjs` を使うスクリプトがその権限で本番を操作する。`~/.config/configstore/firebase-tools.json` や ADC の中身を読まない・出力しない。
- 指示がない限り実行しない（本番を操作するか本番にリクエストする）: `scripts/{create-event,grant-content-admin,revoke-sessions,harden-runtime,security-audit}.cjs`、`tests/public-smoke.cjs`。
- 本番サイトを自動操作せず、本番でのアカウント作成・ログイン・メール送信・DM・フォロー・通報・QR 引き換え・`#admin` 操作もしない。`HOPPO_TEST_URL` / `HOPPO_URL` に本番の URL を入れない。
- `main` への push / merge はオーナーの承認が必要。Pages は CI を待たずに `main` を公開すると考えられる（未確認、§8）ので、CI をゲートとして扱わない。
- LINE 側（LIFF ID、`LINE_CHANNEL_ID`、リッチメニュー、LINE コンソール）に触れない。`richmenu.png` を作り直しても LINE 側は変わらない。
- `.firebaserc`、`firebase.json` / `firebase.qa.json` の `functions`・`firestore` 設定を変えず、`hosting` も足さない（デプロイ対象が変わる）。
- firebase-admin や Firestore REST を使う新しいスクリプト・テストは `projectId: 'demo-hoppo'` に固定し、`FIRESTORE_EMULATOR_HOST` が未設定か `GCLOUD_PROJECT !== 'demo-hoppo'` なら終了させる（`tests/browser-admin.cjs` と同じ）。`applicationDefault()` や `scripts/cloud-admin.cjs` は使わない。エミュレータで `functions` を起動するときは `auth,firestore` も必ず起動する（しないと本番に接続する）。
- Admin SDK で Firestore、Auth の `getUser` / `deleteUser`、`createCustomToken` 以外を呼ばない（本番の実行サービスアカウントに権限がない）。
- `functions/index.cjs` の `options`（`region`、`maxInstances: 10`、`timeoutSeconds: 30`）を変えず、`onDocument*` / `onSchedule` の関数を作らない（予算は月 1,500 円の通知だけで、自動停止はない）。

### 5.2 生成物を手で編集しない

- 【生成物】は元を編集して再生成し、元と一緒にコミットする。
- `client/` や SDK を変えたら `npm run build` して `js/vendor/*.js` をコミットする。CI は差分を検出しないので `git diff --exit-code -- js/vendor` で自分で確かめる。
- `js/data.js` / `js/quiz-extra.js` を変えたら `npm run sync:quizzes`（ずれていると `npm test` が失敗する）。
- PNG は環境（sharp / libvips のバージョン、フォント）によって同じバイト列にならないことがある。ついでに作り直さない。

### 5.3 サーバー側の権限とユーザー保護を緩めない

- `firestore.rules`: すべての `allow write: if false` と末尾の `match /{document=**}` の全拒否を残し、`registered()` / `limited()` / `member()` / `unblocked()` を緩めない。誰でも読めるのは `content/catalog` だけ。そこと元の `js/data.js` / `content-seed.json` に、QR の原文、管理者情報、下書き、利用者データを入れない。
- ブラウザから Firestore に書き込まない。変更はすべて `Cloud.call('<callable>')`。`client/firebase-entry.js` に書き込み系 API を足さない。
- ポイント、採点、スタンプ、QR の引き換え、ランキング（`publicProfiles`）、管理者権限はサーバーだけが決める。cloud モードではクライアントで計算・付与する処理（プレビュー用の分岐、`Store.addPoints`）に切り替えず、`js/store.js` の `if (window.Cloud?.enabled) return` を外さない。設定の取得失敗やサーバーエラーでもプレビュー（デモ）に切り替えない。プレビューのデータをクラウドに移さない。
- callable は必ず `callable()` ラッパーで定義する（`onCall` / `onRequest` を直接使わない）。`enforceAppCheck`、`invoker:'private'`、`serviceAccount`、`S.ORIGINS` を変えない。`const emulator = process.env.FUNCTIONS_EMULATOR === 'true'` の条件を広げたり、`NODE_ENV`・新しい環境変数・`defineString` で切り替える分岐を足したりしない。
- `anonymous: true` は `exchangeLineToken` 専用（付けると `uid()` / `validateSession` が省かれる）。`linkLineAccount` と `deleteAccount` の `recent: true` を外さない。
- 認可の根拠はサーバーが検証した情報だけ: `uid(req)`、ID トークンのクレーム、`req.identity`、`active()` のユーザー状態、`admins/{uid}`。リクエスト内の値（uid、points、correctCount など）やクライアント側のクレームは信用しない。`target()` は相手 ID の形式検査だけで、権限の根拠ではない。
- LINE: `lineVerified` を付与するのは `exchangeLineToken` だけ。本人確認は `verifyLineToken`（LINE の verify API と aud / iss / sub / exp / iat の検査）だけで行い、緩めない。`liff.getProfile()` などクライアントの値やリクエスト内の LINE userId で本人を決めない。
- DM の条件（18 歳以上、双方の `dmEnabled`、ランキング参加、相互フォロー、双方ブロックなし。`P.profile` / `P.adult` / `sendMessage` / `adultBirthday`）を緩めない。
- `deleteAccount` の削除範囲（会話、他人の `following` / `blocks` の参照、`quizSessions`、`users/{uid}`、`lineLinks`、Auth ユーザー）を減らしたり論理削除にしたりしない（`legal.html` の約束）。
- `P.publicProfile` に私的なフィールドを足さない。`functions/content-schema.cjs` の検証を緩めない（XSS 対策）。
- App Check: `js/cloud.js` の `ReCaptchaEnterpriseProvider` と起動時の `await sdk.getAppCheckToken(...)` を外したり替えたりしない。`emulator:true` を localhost 以外で拒否し、emulator 以外で `appCheckSiteKey` を必須にするチェックを残す。`FIREBASE_APPCHECK_DEBUG_TOKEN` を書かない。
- CSP: インライン `<script>`、`on*=` 属性、CDN のスクリプト、外部画像、エミュレータや http のホストを足さない。新しい外部オリジンは正確に該当ディレクティブへ足す。既存のオリジン（reCAPTCHA / Firebase / App Check / Functions / LINE）を削除・統合しない（ブラウザテストは CSP を外すので、消しても CI は通り本番だけが壊れる）。
- カタログやユーザー入力を `innerHTML` に入れるときは必ず `UI.escapeHtml`（使えるなら `textContent`）。`js/app.js` の iframe / `file://` ガードと `js/cloud.js` の `generation` チェックを消さない。
- 共用端末: クラウドのプロフィール、DM、フォロー、ランキングを端末のストレージ（`localStorage` の `hoppou_status_v1`、IndexedDB、Cache Storage なども）に保存しない。`sw.js` の別オリジン非キャッシュ、`js/cloud-config.js` の network-first、`Store.clearRemote({ clearPersonal: true })`、`avatarOwner` の照合を変えない。
- 実物グッズの交換・配送・決済や住所・電話番号の入力を実装しない（`js/shop.js` の cloud モードの交換停止を外さない）。`legal.html` の「データの扱い」にない個人データの保存はオーナーに確認する。

### 5.4 秘密情報と個人情報をコミットしない

- サービスアカウント鍵、LINE チャネルシークレット、refresh token、管理用トークンを追跡ファイルに入れない（`.env*`、`functions/.env*`、`service-account*.json` は gitignore 済み）。
- `js/cloud-config.js` の apiKey / appId / appCheckSiteKey / liffId は公開前提の値。「漏洩」として直したり環境変数に移したりしない。`enabled:false`、`emulator:true`、別プロジェクトの設定でコミットしない（本番が即座に壊れる）。
- 本物の `HOPPO:` QR コードを書かない。`js/data.js` の `HOPPOU-*` / `STAMP-*` はプレビュー専用のデモ。
- `check-secrets` が検出するのは PEM 秘密鍵、JSON の `private_key` / `refresh_token` / `client_secret`、GitHub トークンだけ。LINE のシークレットやアクセストークン、ID トークン、`HOPPO:` コードは検出されない。
- パスワード、ID トークン、LINE の `sub`、IP アドレスをログに出したり保存したりしない。
- 実在の利用者・管理者の情報（メール、UID、LINE userId / `lineHash`、通報内容、DM 本文）を、ドキュメント、コミット、PR、テストデータ、スクリーンショットに書かない。管理者は「オーナーが指定した登録者 1 件」のように書き（a85e458 参照）、テストは `alice` / `bob` などの架空の値にする。

### 5.5 配信ファイルを変えたらキャッシュ番号を上げる

配信ファイル（HTML / JS / CSS / 画像 / vendor）を変える PR では、キャッシュ番号を **PR ごとに 1 回だけ**、`main` の現在値 +1 にする。

- 現在値は `grep -o "CACHE_VERSION = 'v[0-9]*'" sw.js`。同じブランチで上げ済みなら再度上げない。マージ前に `main` が進んだら `main` の値 +1 に合わせ直す。
- `sw.js` の `CACHE_VERSION` 1 か所と `?v=NN` 34 か所を同時に上げる。`index.html` だけ、`sw.js` だけは禁止。
- SW は静的アセットを cache-first で返し再検証しない。上げ忘れや別内容での番号の重複があると、新しい HTML と古い JS が組み合わさって壊れる。検査するテストはない。

```sh
OLD=59 NEW=60; sed -i "s/?v=$OLD\b/?v=$NEW/g; s/CACHE_VERSION = 'v$OLD'/CACHE_VERSION = 'v$NEW'/" index.html manifest.webmanifest sw.js js/cloud.js js/qr.js js/admin.js
grep -rhoE "\?v=[0-9]+|'v[0-9]+'" index.html manifest.webmanifest sw.js js/*.js | sort | uniq -c   # 番号が 1 種類ならよい
```

### 5.6 保存データが参照する名前を変えない

- `localStorage` の `hoppou_status_v1` / `hoppou_device_v2`、`sessionStorage` の `hoppo-line-intent`、URL パラメータ `hoppoLineIntent`、SW キャッシュの接頭辞 `hoppou-`
- 島の ID（`etorofu` / `kunashiri` / `shikotan` / `habomai`）、フレーム・柄・スタンプ・クイズ・ショップ・実績の ID（旧 ID `sticker-erika`、`r-erika-fan` を含む）
- ハッシュルート（`home quiz qr shop license settings stamps social admin`）、`CNAME`、`sw.js` のパスとファイル名
- ID 体系: `line_${sha256(sub)}`、threadId = 2 者の sha256、events の ID = `sha256(code)`、quizResults のキー `${version}:${quizId}`
- Firestore の既存のコレクション名（`users` とその下、`publicProfiles`、`threads`、`lineLinks`、`events`、`quizSessions`、`admin*`、`content/catalog` など）とフィールド名（`points`、`termsVersion`、`lineHash`、`suspended`、`deleting`、`sessionsRevokedAt`、`purgeAt` など）
- `firestore.indexes.json` の TTL（`purgeAt` の 4 件）と既存のインデックスを消さない。`purgeAt` の名前や保持期間（1 日 / 7 日）を変えると、本番の TTL による個人データの自動削除が止まる。
- 旧 github.io のオリジン（`S.ORIGINS`、`content-schema.cjs` の画像パス）は `SECURITY.md` / `PRODUCTION.md` で意図的に許可されている。外すかはオーナーが決める。

コンテンツを外すときは、削除や改名ではなく管理画面の「公開停止（archive）」を使う。

### 5.7 複数の場所で一致させる値

- 規約のバージョン `'2026-10-14'`: `functions/policy.cjs` の `VERSION` と `js/cloud.js`（2 か所）を同時に変える（片方だけだと `ensureAccount` が全ユーザーのログインを拒否する）。`legal.html` の版の日付と `tests/hydration.test.cjs` / `tests/admin-integration.test.cjs` の同じ文字列も更新する。
- テストが正規表現で探すので書式を変えない: `js/cloud.js` の `await import('./vendor/firebase.js?v=NN')`（シングルクォート）、`index.html` の `<meta http-equiv="Content-Security-Policy" content="...">`（属性の順序を含む）。
- `<script defer>` の順: `data.js` → `quiz-extra.js`、`cloud-config.js` → `cloud.js`、`store.js` → `achievements.js`、`app.js` は最後。
- unit テストを足したら `package.json` の `"test"` に登録する（CI は `npm test` を実行する）。`scripts/verify.cjs` の unit 一覧に quiz-catalog / economy がないのは既存の状態で、直さない。
- エミュレータのポートを変えるなら、テストと `js/cloud.js` の `connect*Emulator`（9099 / 5001 が直書き）も合わせる。

### 5.8 テストと CI を緩めない

- テストを通すために、`tests/{rules,security,policy,content,integration,admin-integration}.test.cjs` の拒否ケース・`assertFails`・期待値を削除・緩和したり `skip` / `todo` にしたりしない。失敗したら自分の変更が安全上の前提を壊している。仕様を変える必要があればオーナーに伝える。
- `.github/workflows/test.yml` のステップを消さない。`continue-on-error`、`|| true`、`--audit-level` の引き上げもしない。`scripts/check-secrets.cjs` のパターンを減らさない。
- デプロイするワークフロー、`secrets.*` や `pull_request_target` を使うワークフローを足さない。`permissions: contents: read` を広げない。

## 6. よくある変更の手順

**UI の変更**
1. 新モジュール: `js/foo.js` を IIFE で書き `window.Foo = { init, refresh }` を公開 → `index.html` の `app.js` より前に `<script defer src="js/foo.js?v=NN">` → `sw.js` の `SHELL_ASSETS` に追加 → `js/app.js` の `init()` から呼ぶ。
2. 新ページ: `<section class="page" data-page="x" hidden>` を足し、`js/app.js` の `handleInitialRoute()` の `valid` と `showFileNotice()` の `routes` の両方に `'x'` を加える。
3. §5.5 に従い、`npm test`、可能なら `verify.cjs`。

**Cloud Function の追加・変更**
1. `functions/index.cjs` に `exports.x = callable(async req => {...}, { recent?, maxBytes? })`。トランザクション内は、先にすべて読む → `active()` → `consume()` で回数制限 → `P.award` でポイント → `publish()`。再送で困る処理は `requestId` で冪等にする。
2. クライアントは `Cloud.call('x', payload)`。新しいエラーコードは `js/cloud.js` の `errors` に、関数名は `scripts/security-audit.cjs` の `endpoints` に足す。
3. Pages と Functions は別々にデプロイされるので、本番に関数がまだなくても壊れないようにする。方法は、既存の別 callable への切り替え（`js/quiz.js` の `submitWithLegacyApi`）か、`functions/not-found` で「準備中」と表示して止めるかだけ（クライアントでの計算・付与は §5.3 で禁止）。
4. `tests/integration.test.cjs` にテストを足す（状態を共有し実行順に依存）→ `npm test`、`npm run test:integration`。
5. デプロイ、HTTP 入口の IAM 設定、監査はオーナーが行う。必要な作業をオーナーに伝える。

**Firestore ルールの変更**
1. §5.3 を守って編集し、`tests/rules.test.cjs` に許可と拒否の両方を足す（拒否側: 他人、停止中、削除中、失効済み、未確認）。
2. クライアントのクエリに上限内の `limit()` を付ける（publicProfiles ≤100、threads ≤50、messages ≤100）。複合インデックスは `firestore.indexes.json`。
3. `npm run test:rules`。デプロイはオーナー。

**クイズとコンテンツ（静的データ）**
1. Firestore の `content/catalog` があればそちらが優先され、`js/data.js` の編集は本番に反映されない（本番は人間が `#admin` で編集する）。PR に「本番に反映されない可能性がある」と書く。
2. `js/data.js` の 6 クイズの問題を増減・並べ替えるときは `js/quiz-extra.js` の `existingSources` も合わせる（出典は配列の位置で対応）。`tests/quiz-catalog.test.cjs` が basics[5]、islands[3]、lifestyle[0]/[2] の内容を固定しているので、そこも直す。
3. 新しいセットは `js/quiz-extra.js` の `addQuiz(...)` で足す（`QUIZZES` に直接足すとブラウザでエラー）。形式（`npm test` が検査）: 1 セット 6〜10 問、選択肢ちょうど 4 個（重複なし）、問題文 8 文字以上、解説 14 文字以上、問題文は全体で重複なし。
4. 出典は `QUIZ_SOURCES` のキーで、`www8.cao.go.jp` / `www.mofa.go.jp` に限る。`docs/QUIZ_SOURCES.md` も更新し、出典の本文と照合する。テストを通すためだけに無関係なキーへ付け替えない。根拠を確認できない設問は追加せずオーナーに伝える。
5. 出典の安全装置を外さない: `js/quiz.js` の出典リンク（`quiz-source-link`）、`content-service.cjs` の `data.reviewed !== true` の拒否、`js/admin.js` の内容確認チェックボックス（初期値はチェックなし）。
6. 固定値: 12 セット / 100 問 → `tests/quiz-catalog.test.cjs`、`tests/quiz-browser.cjs`（どのランナーも実行しないので手で直す）、`docs/QUIZ_SOURCES.md`、`README.md`。ランクの閾値とショップの価格 → `tests/economy.test.cjs`。
7. 静的データのフィールドはシードにそのまま入るが、管理画面で保存すると `content-schema.cjs` の `normalize()` が知るものだけが残る。`normalize()` にないフィールドに頼らない。
8. `QUIZ_CATALOG_VERSION`（`js/quiz-extra.js` 2 行目）はオーナーの判断なしに上げない（全ユーザーがポイントを再獲得できる）。`PRODUCTION.md` の「改訂時は版も更新」よりこちらを優先する。
9. `npm run sync:quizzes` → `npm test`。元と生成 JSON を一緒にコミットし、§5.5 に従う。

**スタンプと QR**
1. 静的スタンプは `js/data.js` の `STAMPS` に足す。`id` は変えず `no` は重複させない。→ `sync:quizzes`、`npm test`、§5.5。
2. 本番用の QR は人間が管理画面から発行する。エージェントは発行しない。
3. 発行ロジック（`content-service.cjs` / `content-schema.cjs`）では、トランザクション内の `admins/{uid}` チェック、`baseRevision`、`adminLimits`、`adminAudit` を残す。ポイント 0〜500、有効期限 1 年以内、コードの生の値は `adminEventSecrets` だけに保存、イベント ID は `sha256(code)`。`npm test` と admin-integration を実行する。

**SDK の関数追加・依存の更新**（依頼がなければ他の変更に依存の更新を混ぜない）
1. 関数の追加は `client/firebase-entry.js` に named export。依存の更新は `package.json` を変えて `npm install`（functions は `--prefix functions`）。→ `npm ci` → `npm run build` → `js/vendor/*.js` をコミット。
2. qrcode / lucide を更新したら `js/vendor/ADMIN-LICENSES.txt` と `CREDITS.md` を手で直す。初期化やセッション処理で呼ぶ関数は `tests/auth.test.cjs` / `tests/hydration.test.cjs` のスタブにも足す。新しい通信先は CSP の `connect-src` に足す。§5.5 に従う。

**リリースの準備**: 生成物を最新にし §5.5・§7 を済ませる → `PRODUCTION.md` の「配信アセットは vNN」の行を更新 → 新しい callable やルールに依存するなら「バックエンドを先に、または同時にデプロイ」と PR に書く → マージはオーナー。

## 7. コミット前の確認

- [ ] `node scripts/check-secrets.cjs` と `npm test` が成功する
- [ ] ルールや Functions を変えたら `test:rules`、`test:integration`、admin-integration が成功する
- [ ] UI や認証を変えたら、可能なら `verify.cjs` を実行する
- [ ] Java・エミュレータの JAR（事前取得は `npx firebase setup:emulators:firestore`）・Chromium がなくて実行できなかったテストは、PR に「未実行」と書く（成功と書かない）
- [ ] `client/` や依存を変えたら `npm run build && git diff --exit-code -- js/vendor` が空
- [ ] `js/data.js` / `js/quiz-extra.js` を変えたら生成 JSON もコミットしている
- [ ] 配信ファイルを変えたらキャッシュ番号を PR で 1 回だけ上げ、grep の出力が 1 種類
- [ ] `git diff js/cloud-config.js` が空で、`docs/qa-production/` の差分もない（スクリーンショット更新が目的の場合を除く）
- [ ] `git add -A` / `git add .` / `git commit -a` を使わず、ファイル名を指定して add している
- CI の現状: `test.yml` は `npm audit`（既知の 11 件）を build・テストより前に実行するので、今の CI は audit で止まりテストを 1 つも実行しない。CI の結果を合否として扱わず §4 を自分で実行し、audit の失敗は既知の原因として報告する。Dependabot の PR を自動マージしない。

## 8. 未確定の事項（勝手に直さない）

「確認済み」「検証済み」と書いてよいのは、本番から読み戻して確認した場合だけ。

- 本番に `content/catalog` がすでにあるかは不明（§6 クイズの 1）。
- Pages の公開元ブランチとブランチ保護はリポジトリ外の設定で未確認（「`main` に push すると即公開」は観測と推測）。リポジトリには `.nojekyll` も `_config.yml` もないので、ブランチ配信なら Jekyll の既定処理が適用される。`.nojekyll` を追加・削除しない。
- 未検証（確認しようとせずオーナーに引き継ぐ）: 実機の LINE ログインと連携、メール配信、2 台の端末での通し確認、管理者本人の本番保存、headless の公開スモーク（App Check に阻まれる）、本番の `LINE_CHANNEL_ID` の保存場所。
- 意図が不明な点（依頼がない限り変えず、報告だけする）: `sw.js` は manifest とアイコンを `?v=` なしで precache する（理由は `sw.js` のコメント）が、manifest はアイコンを `?v=NN` 付きで参照するので precache に当たらない／`legal.html` / `legal.css` に `?v=` がない／デモデータ（`RIVALS` など）が残っている。
