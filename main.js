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
  if (shouldSkipHourly(now)) {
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
    try {
      processRow(row, {
        targetFrequency,
        now,
        rssFetcher,
        chatNotifier,
        sheetHandler
      });
    } catch (e) {
      const siteName = row && row.siteName ? row.siteName : 'Unknown';
      console.error(`[ERROR] Processing Error ${siteName}: ${e.message}`);
    }
  });
  console.log(`[DEBUG] processRSSFlow finished.`);
}

/**
 * 深夜停止時間帯を判定する。
 * @param {Date} now
 * @returns {boolean}
 */
function shouldSkipHourly(now) {
  const hour = now.getHours();
  // AM1:00〜AM8:00の間は実行しない (1:00〜7:59)
  if (hour >= 1 && hour < 8) {
    console.log(`[INFO] 現在時刻は${hour}時のため、深夜停止時間帯(AM1:00-AM8:00)として処理をスキップします。`);
    return true;
  }
  return false;
}

/**
 * 1行分の処理を行う。
 * @param {Object} row
 * @param {Object} ctx
 */
function processRow(row, ctx) {
  if (!row || !row.isEnabled) return;
  if (row.frequency !== ctx.targetFrequency) return;
  if (!row.rssUrl) return;

  const lastUpdated = normalizeDate(row.lastUpdatedStr);
  console.log(`[DEBUG] Processing: ${row.siteName} (${row.frequency})`);

  const newItems = ctx.rssFetcher.fetchNewItems(row.rssUrl, lastUpdated);
  if (!newItems || newItems.length === 0) return;

  const targetUrls = parseWebhookUrls(row.webhookUrlStr);
  if (targetUrls.length === 0) {
    console.warn(`[WARN] No valid Webhook URL found in Column G for ${row.siteName}.`);
  } else {
    // 古い順に通知処理
    newItems.reverse().forEach(item => {
      ctx.sheetHandler.appendLog(item, row.siteName, ctx.now);
      ctx.chatNotifier.post(targetUrls, item, row.siteName, row.iconUrl, row.tagInfo);
    });
  }

  ctx.sheetHandler.updateLastUpdated(row.rowIndex, ctx.now);
  console.log(`[DEBUG] -> Updated LastUpdated time for ${row.siteName}`);
}

/**
 * Webhookの文字列を正規化して配列化する。
 * @param {string} webhookUrlStr
 * @returns {Array<string>}
 */
function parseWebhookUrls(webhookUrlStr) {
  if (!webhookUrlStr) return [];
  const raw = webhookUrlStr.toString().split(',');
  const urls = raw
    .map(u => u.trim())
    .filter(u => u.startsWith('http'));
  return [...new Set(urls)];
}

/**
 * 日付の文字列を安全にDate化する。
 * @param {string|Date} dateValue
 * @returns {Date}
 */
function normalizeDate(dateValue) {
  if (!dateValue) return new Date(0);
  const date = dateValue instanceof Date ? dateValue : new Date(dateValue);
  if (isNaN(date.getTime())) return new Date(0);
  return date;
}
