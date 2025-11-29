/**
 * RSSフィードを取得し、スプレッドシートとGoogle Chatへ出力するスクリプト (VLOOKUP連携版)
 * * 【事前準備】
 * スクリプトエディタの「プロジェクトの設定（歯車アイコン）」>「スクリプト プロパティ」にて
 * 以下のプロパティを設定してください。
 * * | プロパティ名 | 値の例 |
 * |:---|:---|
 * | SPREADSHEET_ID | 1A2B3C... (スプレッドシートのURLに含まれるID) |
 * | SHEET_NAME_RSS_MASTER | RSS_Master |
 * | SHEET_NAME_TECH_BLOG | Tech_Blog |
 * ※ SHEET_NAME_CHAT_MASTER は不要になりました（設定に残っていても問題ありません）
 */

/**
 * 【トリガー設定用】毎時実行する関数
 * トリガー設定: 時間主導型 > 時間ベースのタイマー > 1時間おき
 */
function runHourly() {
  const now = new Date();
  const hour = now.getHours();

  // AM1:00〜AM8:00の間は実行しない (1時台〜7時台はスキップ、8時から再開)
  // hour >= 1 && hour < 8 とすることで、1:00〜7:59までを対象とします
  if (hour >= 1 && hour < 8) {
    console.log(`[INFO] 現在時刻は${hour}時のため、深夜停止時間帯(AM1:00-AM8:00)として処理をスキップします。`);
    return;
  }

  processRSSFlow('毎時');
}

/**
 * 【トリガー設定用】日次実行する関数
 * トリガー設定: 時間主導型 > 日付ベースのタイマー > 午前 9時〜10時 など
 */
function runDaily() {
  processRSSFlow('日次');
}

/**
 * メイン処理ロジック
 * @param {string} targetFrequency '毎時' または '日次'
 */
function processRSSFlow(targetFrequency) {
  console.log(`[DEBUG] Start processRSSFlow. Target Frequency: "${targetFrequency}"`);

  // 1. 設定読み込み
  const config = new Config();
  if (!config.isValid()) return;

  // 2. スプレッドシートハンドラー初期化
  const sheetHandler = new SpreadsheetHandler(config);
  if (!sheetHandler.init()) return;

  // 3. RSSフェッチャーとChat通知クラスの初期化
  const rssFetcher = new RSSFetcher();
  const chatNotifier = new ChatNotifier();

  // 4. RSSマスタを読み込み
  const rssData = sheetHandler.getRSSData();
  const now = new Date();

  rssData.forEach(row => {
    // 1. 有効チェック
    if (!row.isEnabled) return;

    // 2. 頻度チェック
    if (row.frequency !== targetFrequency) return;

    if (!row.rssUrl) return;

    let lastUpdated = row.lastUpdatedStr ? new Date(row.lastUpdatedStr) : new Date(0);

    try {
      console.log(`[DEBUG] Processing: ${row.siteName} (${row.frequency})`);
      const newItems = rssFetcher.fetchNewItems(row.rssUrl, lastUpdated);

      if (newItems.length > 0) {
        // 送信先の決定 (G列の値を直接使用)
        let targetUrls = [];
        if (row.webhookUrlStr && row.webhookUrlStr.toString().trim() !== "") {
          // VLOOKUPの結果がカンマ区切りで複数URLを含んでいる場合にも対応
          const urls = row.webhookUrlStr.toString().split(',');
          urls.forEach(u => {
            const url = u.trim();
            if (url.startsWith('http')) {
              targetUrls.push(url);
            }
          });
        }

        targetUrls = [...new Set(targetUrls)];

        if (targetUrls.length === 0) {
          console.warn(`[WARN] No valid Webhook URL found in Column G for ${row.siteName}.`);
        } else {
          // 古い順に通知処理
          newItems.reverse().forEach(item => {
            // Tech_Blogシートに出力
            sheetHandler.appendLog(item, row.siteName, now);

            // Chat送信
            chatNotifier.post(targetUrls, item, row.siteName, row.iconUrl, row.tagInfo);
          });
        }

        // 最終更新日時を更新
        sheetHandler.updateLastUpdated(row.rowIndex, now);
        console.log(`[DEBUG] -> Updated LastUpdated time for ${row.siteName}`);
      }
    } catch (e) {
      console.error(`[ERROR] Processing Error ${row.siteName}: ${e.message}`);
    }
  });
  console.log(`[DEBUG] processRSSFlow finished.`);
}