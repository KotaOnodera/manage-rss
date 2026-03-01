# GAS RSS Get Script

Google Apps Script (GAS) を使用して RSS/Atom フィードを取得し、Google スプレッドシートへの記録と Google Chat への通知を行うスクリプトです。

## 機能

- **RSS/Atom 対応**: RSS 2.0 および Atom フィードのパースに対応しています。
- **スプレッドシート管理**: 購読するフィードの管理や、取得した記事のログ保存をスプレッドシートで行います。
- **Google Chat 通知**: 新着記事を Google Chat (Webhook) に通知します。
- **通知最適化**: 複数Webhookへの送信は `fetchAll` で並列実行します。
- **重複防止**: `Tech_Blog` の記事URLを基準に重複記事を除外し、二重通知を防止します。
- **条件付き取得**: `ETag` / `Last-Modified` を使った条件付きリクエストに対応し、更新がない場合は処理をスキップします。
- **失敗抑制**: フィードの連続失敗回数を管理し、一定回数失敗したフィードを一時停止します（閾値: 3回）。
- **柔軟なスケジュール**: 毎時実行と日次実行のフィードを個別に設定可能です。毎時スキップ時間帯はプロパティで設定できます（デフォルト: AM1:00〜AM8:00）。
- **ドライラン**: 通知・書き込みを行わずに取得/解析だけを行う `runDry()` を利用できます。
- **記事要約ライブラリ**: OpenAI API を使って記事を要約し、Notion に保存するためのライブラリを含みます（任意使用）。

## アーキテクチャ
![](./doc/architecture.svg)

## ファイル構成

```
├── main.js                 # エントリーポイント (runHourly, runDaily, runDry)
├── Config.js               # スクリプトプロパティの読み込み・検証
├── Utils.js                # 共通ユーティリティ関数
├── SpreadsheetHandler.js   # スプレッドシート操作
├── RSSFetcher.js           # RSS/Atom フィード取得・パース
├── ChatNotifier.js         # Google Chat 通知
├── Library/
│   ├── ArticleSummarizer.js  # 記事要約の統括クラス
│   ├── OpenAIClient.js       # OpenAI API クライアント
│   └── NotionClient.js       # Notion API クライアント
├── test/
│   └── LibraryTest.js        # テスト関数
├── appsscript.json         # GAS プロジェクト設定
└── doc/
    ├── architecture.drawio
    └── architecture.svg
```

## セットアップ

### 1. スプレッドシートの準備

以下のシートを持つスプレッドシートを作成してください。

#### シート名: `RSS_Master`
購読するRSSフィードを管理するシートです。1行目はヘッダーとして使用します。

| 列 | 項目名 | 説明 |
| :--- | :--- | :--- |
| A | 有効 | `TRUE` で有効、`FALSE` で無効 |
| B | 取得頻度 | `毎時` または `日次` を指定 |
| C | サイト名 | 通知時に表示されるサイト名 |
| D | RSS URL | フィードのURL |
| E | タグ情報 | 通知に付与するタグ (例: `Tech`, `News`) |
| F | 最終更新日時 | スクリプトが自動更新します (初期値は空欄でOK) |
| G | Webhook URL | 通知先の Google Chat Webhook URL (カンマ区切りで複数可) |
| H | アイコンURL | 通知時に表示するアイコン画像のURL |

#### シート名: `Tech_Blog`
取得した記事のログが保存されるシートです。

| 列 | 項目名 |
| :--- | :--- |
| A | タイトル |
| B | 記事URL |
| C | サイト名 |
| D | 取得日時 |
| E | 記事発行日時 |

#### シート名: `RSS_Meta`
RSS取得のメタデータ（条件付きリクエストと失敗回数）を保存するシートです。1行目はヘッダーとして使用します。

| 列 | 項目名 | 説明 |
| :--- | :--- | :--- |
| A | rowIndex | `RSS_Master` の行番号（2行目始まり） |
| B | etag | 前回レスポンスの ETag |
| C | lastModified | 前回レスポンスの Last-Modified |
| D | failureCount | 連続失敗回数 |
| E | updatedAt | メタデータ更新日時 |

### 2. スクリプトのデプロイ

このリポジトリのコードを Google Apps Script プロジェクトに反映させます。
`clasp` を使用するか、各 `.js` ファイルの内容を GAS エディタにコピー＆ペーストしてください。

### 3. スクリプトプロパティの設定

GAS エディタの「プロジェクトの設定」>「スクリプト プロパティ」にて、以下のプロパティを設定してください。

| プロパティ名 | 値 |
| :--- | :--- |
| `SPREADSHEET_ID` | 作成したスプレッドシートの ID (URLに含まれる文字列) |
| `SHEET_NAME_RSS_MASTER` | `RSS_Master` |
| `SHEET_NAME_TECH_BLOG` | `Tech_Blog` |

#### 任意: 実行スケジュール調整用

| プロパティ名 | 値 |
| :--- | :--- |
| `SKIP_HOURLY_START` | 毎時実行をスキップする開始時刻（0-23, 例: `1`） |
| `SKIP_HOURLY_END` | 毎時実行をスキップする終了時刻（0-23, 例: `8`） |

#### 任意: 記事要約ライブラリ用（OpenAI / Notion）

記事要約ライブラリを使う場合のみ設定してください。

| プロパティ名 | 値 |
| :--- | :--- |
| `OPENAI_API_KEY` | OpenAI API Key |
| `NOTION_API_KEY` | Notion Integration Token |
| `NOTION_DATABASE_ID` | Notion Database ID |

### 4. トリガーの設定

GAS エディタの「トリガー」メニューから、以下のトリガーを設定してください。

- **runHourly**: 時間主導型 > 時間ベースのタイマー > 1時間おき
  - ※ スキップ時間は `SKIP_HOURLY_START` / `SKIP_HOURLY_END` で変更できます
- **runDaily**: 時間主導型 > 日付ベースのタイマー > 午前 9時〜10時 (任意の時間)

## 使い方

1. `RSS_Master` シートに行を追加し、購読したい RSS フィードの情報を入力します。
2. トリガーによりスクリプトが実行されると、新着記事が `Tech_Blog` シートに追記され、指定した Webhook URL に通知が飛びます（重複URLは除外）。
3. 手動で実行する場合は、GAS エディタから `runHourly` または `runDaily` を実行してください。
4. 動作確認のみ行いたい場合は `runDry` を実行してください（通知・シート更新なし）。

## 運用メモ

- `RSS_Meta` は `rowIndex` をキーに `etag` / `lastModified` / `failureCount` を保持します。
- `RSS_Master` の列I以降は本スクリプトでは使用しません（独自の入力規則を維持できます）。
- 条件付き取得で `304 Not Modified` が返った場合、本文取得とパースはスキップされます。
- 連続失敗回数が閾値に達したフィードは一時停止され、成功時に `failureCount` は 0 に戻ります。

## 注意点と回避策

| 観点 | 注意点 | 回避策 |
| :--- | :--- | :--- |
| 重複判定性能 | 重複判定は `Tech_Blog` のURL列全体を毎回読み込むため、件数増加で線形に遅くなります（1.2万件は通常許容範囲）。 | 実行時間が増えたら、直近N件のみ判定する方式に変更するか、URLインデックス専用シートを導入してください。 |
| シート容量 | `Tech_Blog` が肥大化すると読み書き時間が増え、Google Sheetsのセル上限にも近づきます。 | 月次で別シートへアーカイブし、運用対象は直近データに絞ってください。 |
| `RSS_Meta` のキー | `rowIndex` キーは `RSS_Master` の行入れ替え・挿入で不整合が起きる可能性があります。 | `RSS_Master` の行順を大きく変更しない運用にするか、将来的に `rssUrl` キーへ移行してください。 |
| 条件付き取得 | 一部フィードは `ETag` / `Last-Modified` を返さない、または不正な値を返す場合があります。 | 当該フィードの `RSS_Meta`（etag/lastModified）をクリアして再同期してください。 |
| 失敗抑制 | 連続失敗が閾値（3回）に達したフィードは自動停止し、通知されません。 | `RSS_Meta` の `failureCount` を 0 に戻して復帰させ、URLやWebhook設定を確認してください。 |
| 同時実行 | 時間トリガーが重なると競合し、ロック取得失敗で更新がスキップされる可能性があります。 | トリガー時刻をずらし、`runHourly`/`runDaily` の同時起動を避けてください。 |
| Webhook送信 | `fetchAll` による並列送信でも、Chat側のレート制限で失敗することがあります。 | Webhook数を絞る、通知頻度を下げる、失敗ログ（HTTPステータス）を監視してください。 |
| RSS配信時刻 | 配信時刻の遅延や時差により、新着検知の境界付近で揺らぎが出ることがあります。 | `LastUpdated` は最新 `pubDate` 更新のため取りこぼし耐性は高いですが、必要なら重複判定を併用して再実行してください。 |
| OpenAI API | モデルによりパラメータ仕様が異なり、`400` エラーが発生することがあります。 | 本実装は `max_completion_tokens` を使用します。モデル変更時はエラー文を確認してください。 |
| 認証情報管理 | Script Properties に設定するAPIキーの漏えいリスクがあります。 | キーはGitに含めず、定期ローテーションし、不要なキーは即時無効化してください。 |
| 障害調査 | `runHourly` で直接検証すると副作用（通知/書込）が発生します。 | まず `runDry()` で取得/解析のみ検証し、問題がなければ本実行してください。 |

## 記事要約ライブラリ

`Library/ArticleSummarizer.js` は、URL から本文を抽出し OpenAI で要約するためのライブラリです。必要に応じて別の GAS プロジェクトからも利用できます。

### 使い方（例）

```javascript
function summarizeOne() {
  const result = summarizeUrl("https://example.com/article", {
    openaiApiKey: "YOUR_OPENAI_KEY",
    model: "gpt-5.2"
  });
  console.log(result);
}
```

Notion への保存は `Library/NotionClient.js` を直接呼び出して行います。例として `createPage` に `{ url, title, summary, tags }` を渡します。

## テスト

`test/LibraryTest.js` に以下のテストがあります。GAS エディタで `runAllTests` を実行してください。

- `main.js` のスケジュール判定テスト
- `Utils.js` の日付/文字列/重複除外ユーティリティテスト
- `RSSFetcher` の RSS/Atom パーステスト
- `OpenAIClient` / `ArticleSummarizer` テスト（APIキー設定時のみ）

## ライセンス

MIT License
