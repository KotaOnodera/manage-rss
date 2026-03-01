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
 * | SKIP_HOURLY_START | 1 |
 * | SKIP_HOURLY_END | 8 |
 * ※ SHEET_NAME_CHAT_MASTER は不要になりました（設定に残っていても問題ありません）
 */

const FAILURE_THRESHOLD = 3;

/**
 * 【トリガー設定用】毎時実行する関数
 * トリガー設定: 時間主導型 > 時間ベースのタイマー > 1時間おき
 * @returns {void}
 * @example
 * runHourly();
 */
function runHourly() {
  const now = new Date();
  const config = new Config();
  if (shouldSkipHourly(now, config)) {
    return;
  }

  processRSSFlow('毎時', { config: config });
}

/**
 * 【トリガー設定用】日次実行する関数
 * トリガー設定: 時間主導型 > 日付ベースのタイマー > 午前 9時〜10時 など
 * @returns {void}
 * @example
 * runDaily();
 */
function runDaily() {
  processRSSFlow('日次');
}

/**
 * 【手動確認用】ドライラン実行
 * RSS取得と解析のみを行い、通知・シート更新は行わない
 * @returns {void}
 * @example
 * runDry();
 */
function runDry() {
  processRSSFlow('毎時', { dryRun: true });
  processRSSFlow('日次', { dryRun: true });
}

/**
 * メイン処理ロジック
 * @param {string} targetFrequency '毎時' または '日次'
 * @param {Object} [options]
 * @param {boolean} [options.dryRun=false] Dry run flag
 * @param {Config} [options.config] Reuse existing config
 * @returns {void}
 * @example
 * processRSSFlow('毎時');
 */
function processRSSFlow(targetFrequency, options) {
  const opts = options || {};
  console.log(`[DEBUG] Start processRSSFlow. Target Frequency: "${targetFrequency}"`);

  // 1. 設定読み込み
  const config = opts.config || new Config();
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

  // Existing URLs for dedupe (Tech_Blog column B)
  const existingUrls = sheetHandler.getExistingUrls();

  const logRows = [];
  const metadataUpdates = {
    lastUpdated: {},
    etag: {},
    lastModified: {},
    failureCount: {}
  };

  rssData.forEach(row => {
    try {
      processRow(row, {
        targetFrequency: targetFrequency,
        now: now,
        rssFetcher: rssFetcher,
        chatNotifier: chatNotifier,
        sheetHandler: sheetHandler,
        existingUrls: existingUrls,
        logRows: logRows,
        metadataUpdates: metadataUpdates,
        dryRun: !!opts.dryRun,
        failureThreshold: FAILURE_THRESHOLD
      });
    } catch (e) {
      const siteName = row && row.siteName ? row.siteName : 'Unknown';
      console.error(`[ERROR] Processing Error ${siteName}: ${e.message}`);
    }
  });

  if (opts.dryRun) {
    console.log('[INFO] Dry run finished. No sheet updates were applied.');
    return;
  }

  // Apply updates under a single sheet lock.
  sheetHandler.applyUpdatesWithLock(logRows, metadataUpdates);

  console.log('[DEBUG] processRSSFlow finished.');
}

/**
 * 深夜停止時間帯を判定する。
 * @param {Date} now
 * @param {Config} [config]
 * @returns {boolean}
 * @example
 * const skip = shouldSkipHourly(new Date(), new Config());
 */
function shouldSkipHourly(now, config) {
  const start = config && typeof config.SKIP_HOURLY_START === 'number'
    ? config.SKIP_HOURLY_START
    : 1;
  const end = config && typeof config.SKIP_HOURLY_END === 'number'
    ? config.SKIP_HOURLY_END
    : 8;

  const hour = now.getHours();
  const normalizedStart = Math.min(23, Math.max(0, start));
  const normalizedEnd = Math.min(23, Math.max(0, end));

  if (normalizedStart === normalizedEnd) {
    return false;
  }

  const shouldSkip = normalizedStart < normalizedEnd
    ? hour >= normalizedStart && hour < normalizedEnd
    : hour >= normalizedStart || hour < normalizedEnd;

  if (shouldSkip) {
    console.log(`[INFO] 現在時刻は${hour}時のため、深夜停止時間帯(${normalizedStart}:00-${normalizedEnd}:00)として処理をスキップします。`);
  }
  return shouldSkip;
}

/**
 * 1行分の処理を行う。
 * @param {Object} row
 * @param {Object} ctx
 * @returns {void}
 * @example
 * processRow(row, ctx);
 */
function processRow(row, ctx) {
  if (!row || !row.isEnabled) return;
  if (row.frequency !== ctx.targetFrequency) return;
  if (!row.rssUrl) return;

  const currentFailures = parseInteger(row.failureCount, 0);
  if (currentFailures >= ctx.failureThreshold) {
    console.warn(`[WARN] ${row.siteName} is paused after ${currentFailures} failures.`);
    return;
  }

  const lastUpdated = normalizeDate(row.lastUpdatedStr);
  console.log(`[DEBUG] Processing: ${row.siteName} (${row.frequency})`);

  const fetchResult = ctx.rssFetcher.fetchFeedData(row.rssUrl, lastUpdated, {
    etag: row.etag,
    lastModified: row.lastModified
  });

  if (fetchResult.etag) {
    ctx.metadataUpdates.etag[row.rowIndex] = fetchResult.etag;
  }
  if (fetchResult.lastModified) {
    ctx.metadataUpdates.lastModified[row.rowIndex] = fetchResult.lastModified;
  }

  if (fetchResult.notModified) {
    if (currentFailures !== 0) {
      ctx.metadataUpdates.failureCount[row.rowIndex] = 0;
    }
    return;
  }

  if (fetchResult.error) {
    ctx.metadataUpdates.failureCount[row.rowIndex] = currentFailures + 1;
    console.warn(`[WARN] RSS fetch failed for ${row.siteName}: ${fetchResult.error}`);
    return;
  }

  if (currentFailures !== 0) {
    ctx.metadataUpdates.failureCount[row.rowIndex] = 0;
  }

  const newItems = fetchResult.items || [];
  if (newItems.length === 0) return;

  const maxDate = getMaxItemDate(newItems);
  if (maxDate) {
    ctx.metadataUpdates.lastUpdated[row.rowIndex] = maxDate;
  }

  const dedupeResult = dedupeItemsByUrl(newItems, ctx.existingUrls);
  if (dedupeResult.duplicateCount > 0) {
    console.log(`[INFO] ${row.siteName}: skipped ${dedupeResult.duplicateCount} duplicate URLs.`);
  }

  if (dedupeResult.items.length === 0) return;

  if (ctx.dryRun) {
    console.log(`[INFO] Dry run: ${row.siteName} has ${dedupeResult.items.length} new items.`);
    return;
  }

  const targetUrls = parseWebhookUrls(row.webhookUrlStr);
  if (targetUrls.length === 0) {
    console.warn(`[WARN] No valid Webhook URL found in Column G for ${row.siteName}.`);
    return;
  }

  const logRows = [];
  // 古い順に通知・ログ処理
  dedupeResult.items.slice().reverse().forEach(item => {
    logRows.push(buildLogRow(item, row.siteName, ctx.now));
    ctx.chatNotifier.post(targetUrls, item, row.siteName, row.iconUrl, row.tagInfo);
  });

  if (logRows.length > 0) {
    ctx.logRows.push.apply(ctx.logRows, logRows);
  }
}
