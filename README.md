# GAS RSS Get Script

Google Apps Script (GAS) を使用して RSS/Atom フィードを取得し、Google スプレッドシートへの記録と Google Chat への通知を行うスクリプトです。

## 機能

- **RSS/Atom 対応**: RSS 2.0 および Atom フィードのパースに対応しています。
- **スプレッドシート管理**: 購読するフィードの管理や、取得した記事のログ保存をスプレッドシートで行います。
- **Google Chat 通知**: 新着記事を Google Chat (Webhook) に通知します。
- **柔軟なスケジュール**: 毎時実行と日次実行のフィードを個別に設定可能です。毎時実行は深夜帯 (AM1:00〜AM8:00) を自動スキップします。
- **記事要約ライブラリ**: OpenAI API を使って記事を要約し、Notion に保存するためのライブラリを含みます（任意使用）。

## アーキテクチャ
![](./doc/architecture.svg)

## ファイル構成

```
├── main.js                 # エントリーポイント (runHourly, runDaily)
├── Config.js               # スクリプトプロパティの読み込み・検証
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
└── architecture.drawio     # アーキテクチャ図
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
  - ※ AM1:00〜AM8:00 は自動的にスキップされます
- **runDaily**: 時間主導型 > 日付ベースのタイマー > 午前 9時〜10時 (任意の時間)

## 使い方

1. `RSS_Master` シートに行を追加し、購読したい RSS フィードの情報を入力します。
2. トリガーによりスクリプトが実行されると、新着記事が `Tech_Blog` シートに追記され、指定した Webhook URL に通知が飛びます。
3. 手動で実行する場合は、GAS エディタから `runHourly` または `runDaily` 関数を実行してください。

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

`test/LibraryTest.js` に OpenAI と ArticleSummarizer の簡易テストがあります。GAS エディタで `runAllTests` を実行してください。

## ライセンス

MIT License
