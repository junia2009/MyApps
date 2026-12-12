# X への自動投稿

月・水・金の 19:00(日本時間)に、`queue/` の在庫から1件ずつ X に自動で投稿する。確認なしで出る。
出した投稿は `sent/` へ移り、投稿の URL が書き足される。

- しくみ: `.github/workflows/x-post.yml`(定期実行)→ `scripts/x-post.mjs`(投稿)
- 料金: X API は前払いの従量課金。画像つき投稿1件で 約0.02ドル(投稿 0.015 + 画像の説明 0.005)。
  月・水・金なら月に 約13件、40円ほど。**本文に URL を入れると1件 約0.20ドル** になるので、
  URL は入れずにプロフィールのリンク(https://junia2009.github.io/MyApps/)へ案内する。
  (2026年12月時点。値上げがあれば X の Developer Console の料金表で確かめる)

## はじめの設定(1回だけ)

### 1. X の開発者アカウントとアプリを作る

1. 投稿したい X のアカウントでログインしたまま、Developer Console(https://console.x.com 、
   開けないときは https://developer.x.com )を開いて開発者登録をする。使い道の説明には
   「自分の個人開発ゲームの紹介を、自分のアカウントに予約投稿するため」のように書く。
2. **Create App** でアプリを作る(名前は何でもよい。例: `uribou-autopost`)。
3. アプリの **User authentication settings** を開いて、App permissions を **Read and write** にして保存する。
   (Callback URL や Website を聞かれたら、どちらも `https://junia2009.github.io/MyApps/` でよい)
4. **Keys and tokens** で、次の4つを作って控える。どれも一度しか表示されない。
   - API Key と API Key Secret(Consumer Keys)
   - Access Token と Access Token Secret(**手順3のあとで** Generate / Regenerate したもの。
     先に作ったものは読むだけの権限のままで、投稿できない)
5. 支払い(Billing / Credits)でクレジットを買う。まずは最低額で足りる。
   使いすぎ防止の上限(spending limit)も設定しておくと安心。

### 2. GitHub に鍵を登録する

MyApps リポジトリの **Settings → Secrets and variables → Actions → New repository secret** で、
次の名前で4つ登録する(値は手順1-4で控えたもの)。

| 名前 | 値 |
| --- | --- |
| `X_API_KEY` | API Key |
| `X_API_SECRET` | API Key Secret |
| `X_ACCESS_TOKEN` | Access Token |
| `X_ACCESS_SECRET` | Access Token Secret |

### 3. ためしに動かす

1. **Actions → X に自動投稿 → Run workflow**。「ためし」にチェックが入ったまま実行すると、
   投稿せずに次に出す内容だけが表示される。
2. 本当に1件出して確かめるときは、チェックを外して実行する。X に出て、その在庫が `sent/` へ移る。

これで、あとは月・水・金の 19:00 に自動で出ていく。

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

- 出る順は、`at:` の日時を過ぎたもの → ファイル名の順。番号を頭につけておくと順番が読みやすい。
- main に push すると、書き方の誤り(長すぎ・URL 入り・画像がない など)を自動で確かめる。
  手元なら `node scripts/x-post.mjs --check`。
- 在庫が残り3件を切ると、実行結果に注意が出る。空になると実行が失敗になって GitHub からメールが届く。

## 止めたいとき

**Actions → X に自動投稿 → 右上の「…」→ Disable workflow**。再開は同じ場所の Enable。
