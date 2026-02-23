# 実行計画: manage-rss リファクタリング

## 目的
- 保守性と性能の両面を改善し、GASの実行時間と失敗率を低減する
- 既存のトリガー/外部インターフェースを維持しながら内部構造を整理する

## 対象範囲
- `main.js`, `SpreadsheetHandler.js`, `RSSFetcher.js`, `ChatNotifier.js`
- `Library/` 配下の要約/外部APIクライアント
- `test/LibraryTest.js`

## 実行ステップ
1. **共通処理の抽出**
   - 文字列正規化/HTML除去/日付正規化/URL整形を `Utils.js` に集約
   - 既存ヘルパー関数の呼び出し元を置き換える

2. **メインフローの整理**
   - `main.js` の処理を小さな関数に分割
   - 例外処理を集約しログ粒度を整理

3. **スプレッドシートI/Oの最適化**
   - 追加ログは `appendLogs` でバッチ書き込み
   - 最終更新日時は `applyLastUpdatedUpdates` でまとめて更新

4. **RSSパースの安定化**
   - RSS/Atomのパース処理を `parseItemsFromXml` として分離
   - パース失敗時のログとスキップ条件を明確化

5. **外部APIエラーハンドリング改善**
   - OpenAI/Notion APIのHTTPステータスとレスポンス解析を強化
   - JSONパース失敗時のメッセージを明確化

6. **テスト拡充**
   - Utilsのユニットテスト追加
   - RSS XMLパースのテスト追加
   - OpenAI/Notion関連はAPIキーが未設定ならスキップ

## 受け入れ条件
- `runHourly` / `runDaily` が従来通り動作する
- RSS/Atomからの新着取得と通知が継続して行える
- スプレッドシート書き込み回数が削減される
- `runAllTests()` で追加テストが実行できる

## ロールバック
- 既存ファイルのバックアップまたはgitで差分管理
- 問題が出た場合は `Utils.js` 依存を外して旧実装へ戻す
