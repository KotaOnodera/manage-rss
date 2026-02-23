/**
 * SpreadsheetHandler Class
 * Handles interactions with the Google Spreadsheet.
 * @class
 * @example
 * const handler = new SpreadsheetHandler(new Config());
 */
class SpreadsheetHandler {
  /**
   * @param {Config} config
   * @example
   * const handler = new SpreadsheetHandler(config);
   */
  constructor(config) {
    this.config = config;
    this.ss = null;
    this.rssSheet = null;
    this.techBlogSheet = null;
    this._rssRowCount = 0;
    this._rssLastUpdatedColumn = [];
    this._rssEtagColumn = [];
    this._rssLastModifiedColumn = [];
    this._rssFailureCountColumn = [];
  }

  /**
   * Opens the spreadsheet and gets the sheets.
   * @returns {boolean} True if successful, false otherwise.
   * @example
   * if (!handler.init()) return;
   */
  init() {
    try {
      this.ss = SpreadsheetApp.openById(this.config.SPREADSHEET_ID);
      this.rssSheet = this._getSheet(this.config.SHEET_NAME_RSS_MASTER);
      this.techBlogSheet = this._getSheet(this.config.SHEET_NAME_TECH_BLOG);
      if (!this.rssSheet || !this.techBlogSheet) return false;
      return true;
    } catch (e) {
      console.error(`[ERROR] Spreadsheet Open Error: ${e.message}`);
      return false;
    }
  }

  /**
   * Reads RSS data from the RSS Master sheet.
   * @returns {Array<Object>} Array of RSS data objects.
   * @example
   * const rows = handler.getRSSData();
   */
  getRSSData() {
    if (!this.rssSheet) {
      console.error('[ERROR] RSS sheet is not initialized.');
      this._rssRowCount = 0;
      this._rssLastUpdatedColumn = [];
      this._rssEtagColumn = [];
      this._rssLastModifiedColumn = [];
      this._rssFailureCountColumn = [];
      return [];
    }
    const lastRow = this.rssSheet.getLastRow();
    if (lastRow < 2) {
      console.warn('[WARN] RSS_Master is empty.');
      this._rssRowCount = 0;
      this._rssLastUpdatedColumn = [];
      this._rssEtagColumn = [];
      this._rssLastModifiedColumn = [];
      this._rssFailureCountColumn = [];
      return [];
    }

    // A列(有効)〜K列(失敗回数)まで取得
    const rssDataRange = this.rssSheet.getRange(2, 1, lastRow - 1, 11);
    const rssData = rssDataRange.getValues();
    console.log(`[DEBUG] RSS Data Rows: ${rssData.length}`);

    this._rssRowCount = rssData.length;
    this._rssLastUpdatedColumn = rssData.map(row => row[5]);
    this._rssEtagColumn = rssData.map(row => row[8]);
    this._rssLastModifiedColumn = rssData.map(row => row[9]);
    this._rssFailureCountColumn = rssData.map(row => row[10]);

    return rssData.map((row, index) => ({
      rowIndex: index + 2, // 1-based row index in sheet
      isEnabled: row[0],
      frequency: row[1],
      siteName: row[2],
      rssUrl: row[3],
      tagInfo: row[4],
      lastUpdatedStr: row[5],
      webhookUrlStr: row[6],
      iconUrl: row[7],
      etag: row[8],
      lastModified: row[9],
      failureCount: row[10]
    }));
  }

  /**
   * Reads existing URLs from the Tech_Blog sheet.
   * @returns {Object} Map of URL -> true
   * @example
   * const existing = handler.getExistingUrls();
   */
  getExistingUrls() {
    if (!this.techBlogSheet) {
      console.error('[ERROR] Tech_Blog sheet is not initialized.');
      return {};
    }
    const lastRow = this.techBlogSheet.getLastRow();
    if (lastRow < 2) {
      return {};
    }

    const values = this.techBlogSheet.getRange(2, 2, lastRow - 1, 1).getValues();
    const urlSet = {};
    values.forEach(row => {
      const raw = row && row.length > 0 ? row[0] : '';
      if (!raw) return;
      const url = raw.toString().trim();
      if (url) urlSet[url] = true;
    });
    return urlSet;
  }

  /**
   * Updates the Last Updated time for a specific row.
   * @param {number} rowIndex Row index in the sheet.
   * @param {Date} date New date.
   * @returns {void}
   * @example
   * handler.updateLastUpdated(2, new Date());
   */
  updateLastUpdated(rowIndex, date) {
    if (!this.rssSheet) {
      console.error('[ERROR] RSS sheet is not initialized.');
      return;
    }
    // F列(6列目)を更新
    this.rssSheet.getRange(rowIndex, 6).setValue(date);
  }

  /**
   * Batch updates Last Updated values in column F.
   * @param {Object} updatesByRowIndex Map of rowIndex -> Date
   * @returns {void}
   * @example
   * handler.applyLastUpdatedUpdates({ 2: new Date() });
   */
  applyLastUpdatedUpdates(updatesByRowIndex) {
    this.applyUpdatesWithLock([], { lastUpdated: updatesByRowIndex });
  }

  /**
   * Applies log rows and RSS metadata updates under a sheet lock.
   * @param {Array<Array<*>>} logRows
   * @param {Object} metadataUpdates
   * @param {Object} [metadataUpdates.lastUpdated]
   * @param {Object} [metadataUpdates.etag]
   * @param {Object} [metadataUpdates.lastModified]
   * @param {Object} [metadataUpdates.failureCount]
   * @returns {void}
   * @example
   * handler.applyUpdatesWithLock([["Title", "https://example.com", "Site", new Date(), new Date()]], { lastUpdated: { 2: new Date() } });
   */
  applyUpdatesWithLock(logRows, metadataUpdates) {
    const hasLogs = logRows && logRows.length > 0;
    const updates = metadataUpdates || {};
    const hasMetadata =
      (updates.lastUpdated && Object.keys(updates.lastUpdated).length > 0) ||
      (updates.etag && Object.keys(updates.etag).length > 0) ||
      (updates.lastModified && Object.keys(updates.lastModified).length > 0) ||
      (updates.failureCount && Object.keys(updates.failureCount).length > 0);

    if (!hasLogs && !hasMetadata) return;

    this._withSheetLock('applyUpdates', () => {
      if (hasLogs) {
        this._appendLogsNoLock(logRows);
      }
      if (hasMetadata) {
        this._applyRssMetadataUpdatesNoLock(updates);
      }
    });
  }

  /**
   * Appends a log entry to the Tech Blog sheet.
   * @param {Object} item RSS item.
   * @param {string} siteName Site name.
   * @param {Date} now Current timestamp.
   * @returns {void}
   * @example
   * handler.appendLog(item, "Example", new Date());
   */
  appendLog(item, siteName, now) {
    this.appendLogs([buildLogRow(item, siteName, now)]);
  }

  /**
   * Appends multiple log rows to the Tech Blog sheet.
   * @param {Array<Array<*>>} logRows Log rows (2D array).
   * @returns {void}
   * @example
   * handler.appendLogs([["Title", "https://example.com", "Site", new Date(), new Date()]]);
   */
  appendLogs(logRows) {
    if (!logRows || logRows.length === 0) return;

    this._withSheetLock('appendLogs', () => {
      this._appendLogsNoLock(logRows);
    });
  }

  /**
   * Appends log rows without acquiring a lock.
   * @param {Array<Array<*>>} logRows
   * @returns {void}
   * @private
   * @example
   * handler._appendLogsNoLock([["Title", "https://example.com", "Site", new Date(), new Date()]]);
   */
  _appendLogsNoLock(logRows) {
    if (!this.techBlogSheet) {
      console.error('[ERROR] Tech_Blog sheet is not initialized.');
      return;
    }
    if (!logRows || logRows.length === 0) return;

    const rows = logRows.filter(row => row && row.length > 0);
    if (rows.length === 0) return;

    const startRow = this.techBlogSheet.getLastRow() + 1;
    const numCols = rows[0].length;
    this.techBlogSheet.getRange(startRow, 1, rows.length, numCols).setValues(rows);
  }

  /**
   * Applies RSS metadata updates without acquiring a lock.
   * @param {Object} updates
   * @returns {void}
   * @private
   * @example
   * handler._applyRssMetadataUpdatesNoLock({ lastUpdated: { 2: new Date() } });
   */
  _applyRssMetadataUpdatesNoLock(updates) {
    if (!this.rssSheet) {
      console.error('[ERROR] RSS sheet is not initialized.');
      return;
    }
    if (!this._rssRowCount) {
      console.warn('[WARN] RSS metadata cache is empty. Call getRSSData() first.');
      return;
    }

    this._applyColumnUpdatesNoLock(6, this._rssLastUpdatedColumn, updates.lastUpdated, 'LastUpdated');
    this._applyColumnUpdatesNoLock(9, this._rssEtagColumn, updates.etag, 'ETag');
    this._applyColumnUpdatesNoLock(10, this._rssLastModifiedColumn, updates.lastModified, 'LastModified');
    this._applyColumnUpdatesNoLock(11, this._rssFailureCountColumn, updates.failureCount, 'FailureCount');
  }

  /**
   * Applies column updates without acquiring a lock.
   * @param {number} columnIndex 1-based column index
   * @param {Array<*>} cachedValues Cache of column values
   * @param {Object} updatesByRowIndex Map of rowIndex -> value
   * @param {string} label Log label
   * @returns {void}
   * @private
   * @example
   * handler._applyColumnUpdatesNoLock(6, [new Date()], { 2: new Date() }, 'LastUpdated');
   */
  _applyColumnUpdatesNoLock(columnIndex, cachedValues, updatesByRowIndex, label) {
    if (!updatesByRowIndex || Object.keys(updatesByRowIndex).length === 0) return;
    if (!cachedValues || cachedValues.length === 0) return;

    const values = cachedValues.slice();
    Object.keys(updatesByRowIndex).forEach(rowIndexStr => {
      const rowIndex = Number(rowIndexStr);
      if (isNaN(rowIndex)) return;
      const idx = rowIndex - 2;
      if (idx >= 0 && idx < values.length) {
        values[idx] = updatesByRowIndex[rowIndexStr];
      }
    });

    const rangeValues = values.map(value => [value]);
    this.rssSheet.getRange(2, columnIndex, this._rssRowCount, 1).setValues(rangeValues);

    cachedValues.length = 0;
    values.forEach(value => cachedValues.push(value));

    console.log(`[DEBUG] Applied ${label} updates: ${Object.keys(updatesByRowIndex).length}`);
  }

  /**
   * Executes a sheet write operation under a script lock.
   * @param {string} label
   * @param {Function} action
   * @returns {boolean}
   * @private
   * @example
   * handler._withSheetLock('write', () => Logger.log('locked'));
   */
  _withSheetLock(label, action) {
    const lock = LockService.getScriptLock();
    const acquired = lock.tryLock(10000);
    if (!acquired) {
      console.warn(`[WARN] Failed to acquire sheet lock for ${label}.`);
      return false;
    }

    try {
      action();
      return true;
    } catch (e) {
      console.error(`[ERROR] Sheet write failed (${label}): ${e.message}`);
      return false;
    } finally {
      try {
        lock.releaseLock();
      } catch (e) {
        // ignore release errors
      }
    }
  }

  /**
   * Gets a sheet by name with error handling.
   * @param {string} sheetName
   * @returns {GoogleAppsScript.Spreadsheet.Sheet|null}
   * @private
   * @example
   * const sheet = handler._getSheet("RSS_Master");
   */
  _getSheet(sheetName) {
    const sheet = this.ss.getSheetByName(sheetName);
    if (!sheet) {
      console.error(`[ERROR] Sheet Not Found: ${sheetName}`);
      return null;
    }
    return sheet;
  }
}
