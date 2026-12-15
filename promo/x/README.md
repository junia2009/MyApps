# X への自動投稿

月・水・金の 19 時台(日本時間)に、`queue/` の在庫から1件ずつ X に自動で投稿する。確認なしで出る。
出した投稿は `sent/` へ移り、投稿の URL が書き足される。

- しくみ: `.github/workflows/x-post.yml`(定期実行)→ `scripts/x-post.mjs`(投稿)
- 料金: X API は前払いの従量課金。各投稿にゲームの URL を入れている(見た人がそのまま遊べるように)ので、
  1件 約0.20ドル(URL 入りの投稿)+ 画像の説明 0.005ドル。月・水・金なら月に 約13件、400円ほど。
  URL を入れるときは、設定に `allow_url: true` を書く(書き忘れの URL で高くならないように、ないと止める)。
  (2026年12月時点。値上げがあれば X の Developer Console の料金表で確かめる)

## はじめの設定(1回だけ)

X の鍵は OAuth 2.0 を使う(2026年12月1日以降に作ったアプリでは OAuth 1.0a が使えない)。
X のリフレッシュトークンは使うたびに新しいものに入れかわるので、ワークフローが毎回 GitHub の Secrets に
書きもどす。そのための GitHub のトークンも1つ作る。

### 1. X のアプリの設定とトークン

1. Developer Console(https://console.x.com )でアプリを開く。
2. **ユーザー認証の設定(User authentication settings)** を開いて、次のようにして保存する。
   - アプリの権限(App permissions): **Read and write**
   - アプリの種類(Type of App): **Web App, Automated App or Bot**
   - Callback URL と Website: どちらも `https://junia2009.github.io/MyApps/` でよい
3. **Keys & Tokens** で、次の3つを控える。
   - **クライアントID**
   - **クライアントシークレット**(見えないときは Rotate で作りなおす)
   - **アクセストークン** の欄の「生成」で出る **リフレッシュトークン**(アクセストークンのほうは使わない)。
     **手順2のあとで** 生成すること。先に作ったものは投稿の権限がない
4. 支払い(Billing / Credits)でクレジットを買う。まずは最低額で足りる。使いすぎ防止の上限も設定しておくと安心。

### 2. GitHub のトークンを作る(リフレッシュトークンを書きもどすため)

1. GitHub の **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**。
2. 名前: `x-autopost`。有効期限: 長め(1年など。切れたら作りなおして、下の `SECRETS_PAT` を登録しなおす)。
3. Repository access: **Only select repositories** で **MyApps** だけを選ぶ。
4. Permissions → Repository permissions → **Secrets** を **Read and write** にする(ほかは触らない)。
5. Generate して出たトークンを控える。

### 3. GitHub に鍵を登録する

MyApps リポジトリの **Settings → Secrets and variables → Actions → New repository secret** で4つ登録する。

| 名前 | 値 |
| --- | --- |
| `X_CLIENT_ID` | クライアントID |
| `X_CLIENT_SECRET` | クライアントシークレット |
| `X_REFRESH_TOKEN` | リフレッシュトークン |
| `SECRETS_PAT` | 手順2の GitHub のトークン |

### 4. ためしに動かす

1. **Actions → X に自動投稿 → Run workflow**。「ためし」にチェックが入ったまま実行すると、
   投稿せずに「@アカウント名 として投稿します」と、次に出す内容が表示される。
2. 本当に1件出して確かめるときは、チェックを外して実行する。X に出て、その在庫が `sent/` へ移る。

これで、あとは月・水・金の 19:00 に自動で出ていく。

## 19時ぴったりに出す(Cloudflare の目覚まし時計)

GitHub の定期実行は時間どおりに動く保証がない(遅れたり、飛ばされたりする)。そこで Cloudflare の
Cron Triggers(`workers/x-alarm/`)が月・水・金の 19:00 に起きて、「X に自動投稿」を呼ぶ。
GitHub の定期実行は使わない(遅れたり、丸一日あとに別の曜日に走ったりした)。自動の実行は、日本時間の月・水・金で、その日まだ出していないときだけ出す。

はじめに1回だけ:

1. **GitHub のトークンに権限を足す**: GitHub の Settings → Developer settings → Personal access tokens →
   Fine-grained tokens → `x-autopost` → **Edit**。Repository permissions の **Actions** を **Read and write** にして
   **Update**(トークンの値は変わらないので、Secrets の登録しなおしは要らない)。
2. **Cloudflare の API トークンを作る**: Cloudflare のダッシュボード → 右上の人のアイコン → **My Profile** →
   **API Tokens** → **Create Token** → 「**Edit Cloudflare Workers**」の **Use template** → いちばん下まで進んで
   **Create Token**。出てきたトークンを控える。
3. **Cloudflare のアカウント ID を控える**: ダッシュボードの **Workers & Pages** を開くと、右側に **Account ID** がある。
4. MyApps の **Settings → Secrets and variables → Actions** に2つ登録する。
   `CLOUDFLARE_API_TOKEN`(2のトークン)と `CLOUDFLARE_ACCOUNT_ID`(3の ID)。
5. **Actions → X の目覚まし時計を配信 → Run workflow**。緑のチェックになれば、Cloudflare に `x-alarm` が入っている。

## 在庫の足しかた

`queue/` に `.md` を1つ足すと1件。書き方は `queue/_template.md`(`_` で始まるファイルは投稿されない)。

```
---
image: media/hexfrontier/og.jpg   # 添える画像。なくてもよい
alt: 画像の説明                   # なくてもよい
# at: 2026-12-24 19:00            # この日時より後の回で出したいときだけ
---
本文(全角で140字くらいまで)
```

- ゲームの URL は本文の最後(ハッシュタグの前)に `▶ https://junia2009.github.io/<ゲーム>/` の形で入れて、設定に `allow_url: true` を書く。
- 出る順は、`at:` の日時を過ぎたもの → ファイル名の順。番号を頭につけておくと順番が読みやすい。
- main に push すると、書き方の誤り(長すぎ・URL 入り・画像がない など)を自動で確かめる。
  手元なら `node scripts/x-post.mjs --check`。
- 在庫が残り3件を切ると、実行結果に注意が出る。空になると実行が失敗になって GitHub からメールが届く。

## 鍵をつくりなおす(画像を上げる権限をつける)

Developer Console の「生成」で出るリフレッシュトークンには、画像を上げる権限(`media.write`)が付かない。
その鍵のままだと、投稿は文章だけになる(実行結果に注意が出る)。画像つきにするには、1回だけ次をする。

1. X のアプリの **ユーザー認証の設定** の **Callback URI / Redirect URL** に、
   `https://junia2009.github.io/MyApps/promo/x/callback.html` を足して保存する(いまの URL は消さなくてよい)。
2. **Actions → X の鍵をつくりなおす → Run workflow** を押す。
3. 実行を開くと、Summary に「ここを押して X でログイン」のリンクが出る(出るまで20秒ほど)。押して、X の画面で **許可(Authorize app)** を押す。
4. GitHub の Issue 作成画面に自動で進むので、そのまま **Create** を押す。数秒でワークフローが読んで Issue を閉じ、
   `X_REFRESH_TOKEN` を新しい鍵に入れかえる。Summary に「権限: … media.write …」と出れば完了。

## うまくいかないとき

- 「リフレッシュトークンで鍵を取りなおせませんでした」: X のリフレッシュトークンが使えなくなっている。
  Developer Console でもう一度「生成」して、`X_REFRESH_TOKEN` を登録しなおす。
- 「X_REFRESH_TOKEN を書きもどせませんでした」: `SECRETS_PAT` の期限切れか権限不足。手順2で作りなおして登録しなおし、
  そのうえで上と同じく `X_REFRESH_TOKEN` も登録しなおす。

## 止めたいとき

**Actions → X に自動投稿 → 右上の「…」→ Disable workflow**。再開は同じ場所の Enable。
