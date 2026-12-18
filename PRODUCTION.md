# 本番接続・公開手順

独自ドメインのフロントはGitHub Pages、バックエンドはFirebaseです。リリース判断では、以下の配信候補と実配信の状態、実端末の結果を区別します。

## 構成

- 静的フロント：GitHub Pages。SDKは固定した npm lockfile から `npm run build` でローカル配信用にバンドルします。
- 通常ログイン：Firebase Authentication のメール・パスワード。確認メール、パスワード再設定、永続ログイン、ログアウト。
- LINE：LIFFのIDトークンを callable `exchangeLineToken` に渡し、LINE verify APIで検証後、Firebaseカスタムトークンを発行。既存のメール確認済みアカウントへの連携は、明示同意後に別の callable `linkLineAccount` で行います。LINEプロフィールを認証の証拠として信用しません。
- データ：Firestore。ブラウザからの書き込みは全て拒否し、Cloud Functionsが登録、ポイント、フォロー、DMを操作。
- App Check：reCAPTCHA Enterprise。全callableで必須（ローカルエミュレーター以外）。Firestoreにも強制適用済みです。

## 公開候補（未配信）

候補の配信アセットはv68。利用条件は2026年12月18日版。QR有効・利用記念スタンプ取得済み・ご当地スタンプとショップは準備中。設定のバージョンは読み込んだHTMLのmanifest参照と連動します。

- 規約の版は `functions/policy.cjs` と `js/cloud.js`、`legal.html` で一致させ、規約更新時は新しい版への同意を得てから学習記録を復元します。すでに新しい版に同意したアカウントには再度求めません。
- 旧画面と新しい `ensureAccount` の組み合わせはバージョン不一致で接続できません。FunctionsとPagesを同じリリースで更新し、片方だけを長時間公開しないでください。クライアントの更新後は再読み込みが必要です。旧版に戻す場合も両方を合わせ、規約への同意を一括で書き換えないでください。
- スマホの外部ブラウザでは「LINEでログイン」がLIFF URLを直接開きます。元のブラウザで利用したい場合は「このブラウザでLINEログイン」を選択します。LINE内のログインと外部ブラウザのログインは別セッションです。実機では両方の導線でログイン後のページと学習記録を照合してください。

- `quiz.html` は内閣府資料と照合した公開用の抜粋3問。採点、ポイント、ログイン、データ保存はありません。アプリ側とは別の静的教材で、出典や問題の変更時は両方を照合します。
- 検索用ファビコンのURL `assets/images/icon-192.png` はリリース番号を付けず固定します。`node scripts/render-app-icons.cjs` はルートの予備アイコンも同時に生成します（既存のPNGから予備だけを更新する場合は `--favicon-only`）。
- ホームと体験版の共有画像は `node scripts/render-share.cjs` で生成します。元画像は既存の四島アイコンです。
- ルートにある32桁の英数字のテキストファイルはIndexNowがサイトを確認するための公開ファイルです。URLの更新通知は公開後に該当ページのみを対象とし、認証用パラメータや利用者データを送りません。

Functionsの依存ロックと規約版の更新はPagesとは別に反映が必要です。Firestoreルールや既存のユーザーデータの一括変更は不要です。配信後は実機のLINEで公式アカウントのリッチメニューからクイズを開き、同意前後の表示・ニックネーム・累計ポイントを確認し、閉じて再度開いたときに再同意や再登録を求められないことを確認します。

## 試験公開の履歴

配信アセットはv63。LINE内の起動時はLIFFの初期化とFirebaseのログイン状態の確認を先に行い、認証・データ取得後にリッチメニューの移動先を開きます。通常のWebアクセスは自動でLINEに遷移しません。LINE側の設定・サーバーの変更はありません。

v62からQR読み取りを再開し、利用記念スタンプを全利用者に表示します。利用記念スタンプは無条件の表示専用で、ポイントやご当地スタンプの成績には加算しません。未取得のご当地スタンプは準備中表示とし、有効なイベントコードによるサーバー側の取得処理は利用できます。ショップの休止は継続します。通常表示への再開時は `index.html` の対応する `data-stamps-paused` / `data-shop-paused` を外し、次のキャッシュ番号で配信してください。

配信アセットはv59（コンテンツ管理とローカルファイル起動の案内を追加）。GitHub Pagesのビルド完了と独自ドメインでのv59管理スクリプトの配信を確認済み。管理API・関連クイズAPI・スタンプ取得API・Firestoreルールも本番反映済みで、読み取り専用のセキュリティ監査は全項目成功しました。利用者が再指定したメール確認済みアプリ登録者1件へ初期管理者権限を付与し、保存結果を確認済みです。管理者本人による本番保存は未確認です。操作方法・制限は `docs/CONTENT-ADMIN.md` を参照してください。`docs/RELEASE-CHECK.md` は以前のリリース時点の記録です。v55・v56の防御・運用手順は `SECURITY.md`、本番の読み戻しは `node scripts/security-audit.cjs` を参照してください。

- 会社アカウントで専用プロジェクト `hoppo-status-vifight` とWebアプリを作成。
- Firestoreは東京 `asia-northeast1`、削除保護あり。ルールとインデックスは配備済み。
- Email/Passwordを有効化。利用者の明示承認により最低6文字へ変更（長めを推奨）。メール列挙保護、日本語メール設定を維持。
- `hoppo-status.vifight.com` とGitHub PagesドメインをFirebase Authの承認済みドメイン・reCAPTCHA Enterpriseの許可ドメインに登録。
- 管理者がChrome画面でBlazeの請求先接続を完了。Firebase APIでも有効化を確認。
- FirestoreのApp Check強制適用は設定済み。ビルドイメージの保持期間は7日。
- v55で実行IDを `hoppo-runtime` に分離。Firestore操作、Auth利用者の取得・削除、ログ出力と自身へのsignBlobだけに限定。ビルド用compute IDのアプリデータ・Auth管理権限と自己トークン権限は解除済みです。秘密鍵ファイルは発行していません。
- 月10米ドルの目安として承認された月1,500円（請求通貨JPY）の予算通知を、このプロジェクトだけに設定。実績50/90/100%および月末予測100%で通知。支出の自動停止は設定していません。
- Web設定を `enabled: true` に変更。LINE Loginチャネルは公開済み、LIFF `2012022040-tYo7QPPo` の接続先は独自ドメイン。実LINEアカウントでのログイン・既存アカウントへの連携は未検証。
- v55は一括クイズ採点 `submitQuiz` を含む15関数が対象。`allUsers`へのInvoker付与は組織ポリシーで拒否されたため、対象サービスのHTTP入口でFirebase認証・メール確認・App Checkを要求。匿名のLINE交換もApp CheckとLINE公式verifyが必須。未認証の実HTTP拒否は監査スクリプトで確認します。
- v59で16件目の `manageContent` を追加。同サービスのみHTTP入口のIAMチェックを外し、Firebase認証・メール確認・App Check・サーバー管理者権限で保護。組織の共有制限は維持し、未認証HTTP要求の拒否と管理用コレクションの直接アクセス拒否を本番で確認しました。
- LINE公式アカウント `@569qepzp` の6分割リッチメニューは表示設定済み。友だち追加URLは `https://lin.ee/zHLPt21`。画像には現在許可されているしろくま素材のみを使用。
- Squarespaceの `hoppo-status` CNAME、GitHub Pagesのカスタムドメイン設定、HTTPS応答を確認。GitHub PagesのフロントとFirebaseのバックエンドは別の配備先です。どちらも公開後に読み戻して確認します。
- `functions/index.cjs` の `invoker: 'private'` は `allUsers` IAM付与を避けるためです。承認後に各サービスのIAMチェックだけを別途設定し、再配備後にもHTTP入口の状態を確認してください。
- Googleは会社アカウントのMFAを2026-10-20までに設定するよう案内。本人による設定が必要。

## ポイントとコミュニティ

- 本番登録時は0ポイントから開始。端末内プレビューのポイント・NPC・DMを取り込みません。
- ログインボーナスはサーバー時刻の日本日付で1日1回。クイズはサーバー上の回答と版ごとのベスト成績で向上分のみ付与。
- イベントコードはサーバー発行・期限付き・利用者単位で1回。スタンプ付きコードは同じスタンプの再取得不可。QRだけで位置・来場を証明するものではありません。
- ランキングは公開を選んだ実ユーザーの累計獲得ポイント・上位100名。メール・地域・生年月日・自己紹介は公開しません。
- フォローは100人まで。DMは18歳以上の自己申告、双方のDM有効設定、相互フォロー、双方にブロックなしが条件。18歳未満は学習・ランキングを利用できますがDMは不可。運営方針として公開前に確認してください。
- DMは200文字、5件/分、200件/日。再送IDで重複を防止。通報は10件/日。送信回数制限は不正アクセスを完全に防ぐ保証ではありません。
- アカウント削除は直近5分以内のログインが必要。関連DMは相手側を含む会話ごと削除。通報記録は安全管理のため別管理（保存方針を公開前に確定）。
- 既存プロフィールのローカル編集は「プロフィールと公開設定を保存」でクラウドへ反映。画像・表示設定は端末内のみ。
- 実物グッズの交換・配送・送料決済は未実装。本番モードで交換処理を停止しています。

## Firebase設定

1. Firebaseプロジェクトを作成し、Webアプリを登録します。Firestoreのロケーションを選んでください（後から容易には変更できません）。Functionsは `asia-northeast1` です。
2. AuthenticationのEmail/Passwordを有効にします。承認済みドメインに `hoppo-status.vifight.com` と `playmark0227-svg.github.io` を追加。確認・再設定メールの日本語文面、送信者と戻り先URLを設定。パスワードポリシーは承認済みの6文字以上にし、メール列挙保護を有効にします。長めのパスワードを推奨します。
3. Cloud Functions利用の課金プラン・予算通知・監視を管理者が確認して設定します。専用プロジェクト・Blaze接続・月1,500円の予算通知は設定済み。予算通知は支出の自動停止ではありません。
4. App CheckにWebアプリとreCAPTCHA Enterpriseサイトキーを登録し、配信ドメインを承認します。
5. Node 22とJava 21以上で依存を用意して検証します。

```sh
npm ci
npm ci --prefix functions
npm run build
npm test
npm run test:rules
npm run test:integration
npx firebase login
npx firebase deploy --project YOUR_PROJECT_ID --only firestore,functions
```

6. `js/cloud-config.js` の公開可能なWeb設定 `apiKey/authDomain/projectId/appId` と `appCheckSiteKey` を入力します。サービスアカウント秘密鍵、LINEチャネルシークレット、管理用トークンはここへ絶対に入れません。
7. このプロジェクトでは `liffId` を設定済みです。別環境でLINEを使わない場合のみ空にします。2台の実端末で登録・確認メール・再設定・フォロー・DM・ブロック・削除を確認してください。SW/アセットのバージョンも更新してください。
8. 通信先・App Check・インデックスが正常か本番で確認し、未設定表示が消えたことだけでは接続完了と判断しないでください。

## LINE接続と残る検証

1. LINE Loginチャネル `2012022040` は公開済み。LIFF `2012022040-tYo7QPPo` は `https://hoppo-status.vifight.com/` を接続先とし、`openid` を要求します。通常のメールログインも残します。
2. サーバー環境の `LINE_CHANNEL_ID` はこのチャネルIDに設定済み。リポジトリには秘密鍵・管理用トークンを含めません。IDトークンはLINEのverify APIでチャネル・発行者・有効期限を検査します。
3. 実行サービスアカウント `hoppo-runtime@hoppo-status-vifight.iam.gserviceaccount.com` 自身に、`iam.serviceAccounts.signBlob` だけのカスタムロールを付与済みです。以前のcompute IDのToken Creatorは解除しました。カスタムトークン用の鍵ファイルは作成していません。
4. 既存のメール確認済みアカウントからの連携は本人の同意を要求し、`lineLinks` に一意に記録します。別の学習記録があるLINEアカウントは自動統合せず拒否します。先にLINEだけで新規学習記録を作った場合も自動統合しません。
5. `tests/browser-line.cjs` は同梱LIFF SDKとFirebaseエミュレーターを使用し、LINEの外部通信と交換・連携APIの応答を模擬します。実機では各メニューから目的の画面・所持ポイントが復元されるか、初回同意、既存メールとの連携、期限切れ・別チャネル拒否、別端末での再ログインを確認してください。メール登録者は初回「利用を開始」の前に「登録済みのメールでログイン」を選び、アカウント管理で連携します。

## イベントコード発行

v59のコンテンツ管理画面では、スタンプのタイトル・説明・ヒント・所在地を編集し、そのままQRの発行・PNG保存・印刷・無効化ができます。管理者アカウントの指定後に使用できます。操作と権限設定は [docs/CONTENT-ADMIN.md](docs/CONTENT-ADMIN.md) を参照してください。クイズ・商品・ふるさと納税・お知らせ・四島紹介・ライセンスも下書きと公開を分けて管理します。

以下は従来の緊急発行用CLIです。管理者のApplication Default Credentialsでのみ実行します。会場名・ポイント・期限・必要ならスタンプIDを指定します。コマンドはFirestoreへ書き込むため、発行内容を確認してから実行してください。管理画面による後日のコード再表示には対応しません。

```sh
node scripts/create-event.cjs YOUR_PROJECT_ID 'イベント名' 50 '2026-12-01T09:00:00+09:00' nosappu
```

標準出力に出た `HOPPO:...` をQR化して会場へ設置。この旧CLIではハッシュのみ保存します。管理画面発行では再表示のため原文を別の非公開コレクションへ保存し、管理APIだけが参照します。会場内の共有QRなので転送・撮影で他人に渡る可能性があります。来場認証が必要なら受付担当者の検証や短時間更新などを追加してください。

## 公開前の必須確認

- `legal.html` の連絡・削除依頼窓口、未成年の利用条件、通報対応、保持方針が実際の運用と一致するか、運営責任者が公開前に確認してください。
- 通報の確認担当と対応時間を決める。`reports` のpendingを監視し、必要なら `users/{uid}.suspended = true` にして公開プロフィールを削除（管理者操作）。通報だけで自動対応が完了する仕組みではありません。
- Quizの出典・全設問・解説の正確性を公式資料で再確認。サーバーへの移行は教材の事実確認を意味しません。改訂時は `scripts/catalog.cjs` の版も更新して生成し直す。
- しろくま素材と地図・写真の利用権・必要なクレジットを確認。エリカちゃんの素材は使用しません。
- 古い配布用Word/Excelには旧仕様が残っています。今回のクラウド仕様と合わせた再生成は別途必要です。
- DM、通報、学習履歴の保持期間と削除運用を確定。quizSessionsは30分で論理失効し、新規レコードは1日後のTTL対象です。limits・authLimits・quizSubmissionsの新規レコードは7日後のTTL対象です。4つのTTLポリシーはACTIVEを読み戻し済み。期限フィールドのない旧レコードは別途削除管理が必要です。
- Firebaseの本番プロジェクト・監視・予算・アクセス権・App Check強制適用・バックアップを確認。未設定のまま「本番公開済み」と案内しない。

## ローカル検証

`npm run test:rules` は所有者以外の読み取り、改ざん、第三者DM、ブロックを検査。`npm run test:integration` はメール確認、日次・QRの同時実行、クイズの再挑戦、相互フォロー、重複DM、通報、削除を実Functionsで検査します。

`tests/browser.cjs` はプレビュー3サイズ、`tests/browser-cloud.cjs` はエミュレーターの2人登録、実DM通信、メール確認済みユーザーへのLINE連携導線を検査。スクリーンショットは `docs/qa-production/` に保存。ブラウザテスト用のHTTPエミュレーター許可はテスト環境だけで、本番CSPは変更しません。実LINE認証・実メール到達・本番App Checkはこのテストの対象外です。

`tests/public-smoke.cjs` は公開URLのスマホ・PC表示とログイン導線を撮影します。2026-10-15のヘッドレスChromeではApp Checkを通過できず、この自動検査は未完了です。同日の通常ChromeではApp Check確認後にメール・LINEログインボタンが有効になることと表示を確認しました。今回のセキュリティ検証では実ユーザーのパスワード入力・メール送信・LINEサインインは行っていません。認証UIの有効化と実サインインの検証は分けて扱ってください。

開発ツール側の既知依存警告が残っていますが、本番Functions依存のnpm auditは0件でした。新しい依存の更新時にも検査してください。本番のNode22でもエミュレーターテストを行い、CIもNode22に固定しています。

## 公式資料

- https://firebase.google.com/docs/auth/web/password-auth
- https://firebase.google.com/docs/firestore/security/rules-conditions
- https://firebase.google.com/docs/auth/admin/create-custom-tokens
- https://developers.line.biz/en/docs/liff/using-user-profile/
