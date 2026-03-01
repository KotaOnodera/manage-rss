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
    this.metaSheet = null;
    this._metaSheetName = 'RSS_Meta';
    this._rssRowCount = 0;
    this._rssLastUpdatedColumn = [];
    this._metaByRowIndex = {};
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
      this.metaSheet = this._getSheet(this._metaSheetName);
      if (!this.rssSheet || !this.techBlogSheet || !this.metaSheet) return false;
      return true;
    } catch (e) {
      console.error(`[ERROR] Spreadsheet Open Error: ${e.message}`);
      return false;
    }
  }

  /**
   * Reads RSS data from the RSS Master sheet.
   * Metadata (ETag/Last-Modified/failureCount) is joined from RSS_Meta.
   * @returns {Array<Object>} Array of RSS data objects.
   * @example
   * const rows = handler.getRSSData();
   */
  getRSSData() {
    if (!this.rssSheet) {
      console.error('[ERROR] RSS sheet is not initialized.');
      this._rssRowCount = 0;
      this._rssLastUpdatedColumn = [];
      this._metaByRowIndex = {};
      return [];
    }
    const lastRow = this.rssSheet.getLastRow();
    if (lastRow < 2) {
      console.warn('[WARN] RSS_Master is empty.');
      this._rssRowCount = 0;
      this._rssLastUpdatedColumn = [];
      this._metaByRowIndex = {};
      return [];
    }

    // Read only A-H from RSS_Master (I+ may have independent validation rules).
    const rssDataRange = this.rssSheet.getRange(2, 1, lastRow - 1, 8);
    const rssData = rssDataRange.getValues();
    console.log(`[DEBUG] RSS Data Rows: ${rssData.length}`);

    this._rssRowCount = rssData.length;
    this._rssLastUpdatedColumn = rssData.map(row => row[5]);
    this._metaByRowIndex = this._getRssMetaByRowIndex();

    return rssData.map((row, index) => {
      const rowIndex = index + 2;
      const meta = this._metaByRowIndex[rowIndex] || {};
      return {
        rowIndex: rowIndex, // 1-based row index in sheet
        isEnabled: row[0],
        frequency: row[1],
        siteName: row[2],
        rssUrl: row[3],
        tagInfo: row[4],
        lastUpdatedStr: row[5],
        webhookUrlStr: row[6],
        iconUrl: row[7],
        etag: meta.etag || '',
        lastModified: meta.lastModified || '',
        failureCount: parseInteger(meta.failureCount, 0)
      };
    });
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
   * LastUpdated stays on RSS_Master column F, and other metadata is stored in RSS_Meta.
   * @param {Object} updates
   * @returns {void}
   * @private
   * @example
   * handler._applyRssMetadataUpdatesNoLock({ lastUpdated: { 2: new Date() }, etag: { 2: 'abc' } });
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
    this._applyMetaUpdatesNoLock(updates);
  }

  /**
   * Applies RSS_Meta updates (etag, lastModified, failureCount).
   * @param {Object} updates
   * @returns {void}
   * @private
   * @example
   * handler._applyMetaUpdatesNoLock({ etag: { 2: 'abc' }, failureCount: { 2: 1 } });
   */
  _applyMetaUpdatesNoLock(updates) {
    if (!this.metaSheet) {
      console.error('[ERROR] RSS_Meta sheet is not initialized.');
      return;
    }

    const hasMetaUpdates =
      (updates.etag && Object.keys(updates.etag).length > 0) ||
      (updates.lastModified && Object.keys(updates.lastModified).length > 0) ||
      (updates.failureCount && Object.keys(updates.failureCount).length > 0);
    if (!hasMetaUpdates) return;

    const metaByRowIndex = this._getRssMetaByRowIndex();
    const updatedAt = new Date();
    const targetRowIndices = {};

    ['etag', 'lastModified', 'failureCount'].forEach(key => {
      const map = updates[key] || {};
      Object.keys(map).forEach(rowIndexStr => {
        targetRowIndices[rowIndexStr] = true;
      });
    });

    const appendRows = [];
    const updateRows = [];

    Object.keys(targetRowIndices).forEach(rowIndexStr => {
      const rowIndex = Number(rowIndexStr);
      if (isNaN(rowIndex)) return;

      const existing = metaByRowIndex[rowIndex] || {};
      const next = {
        etag: existing.etag || '',
        lastModified: existing.lastModified || '',
        failureCount: parseInteger(existing.failureCount, 0),
        updatedAt: existing.updatedAt || ''
      };

      if (updates.etag && Object.prototype.hasOwnProperty.call(updates.etag, rowIndexStr)) {
        next.etag = updates.etag[rowIndexStr] || '';
      }
      if (updates.lastModified && Object.prototype.hasOwnProperty.call(updates.lastModified, rowIndexStr)) {
        next.lastModified = updates.lastModified[rowIndexStr] || '';
      }
      if (updates.failureCount && Object.prototype.hasOwnProperty.call(updates.failureCount, rowIndexStr)) {
        next.failureCount = parseInteger(updates.failureCount[rowIndexStr], 0);
      }
      next.updatedAt = updatedAt;

      const rowValues = this._buildMetaRowValues(rowIndex, next);
      if (existing.metaRowIndex) {
        updateRows.push({ rowIndex: existing.metaRowIndex, values: rowValues });
      } else {
        appendRows.push(rowValues);
      }

      metaByRowIndex[rowIndex] = {
        etag: next.etag,
        lastModified: next.lastModified,
        failureCount: next.failureCount,
        updatedAt: next.updatedAt,
        metaRowIndex: existing.metaRowIndex || null
      };
    });

    updateRows.forEach(item => {
      this.metaSheet.getRange(item.rowIndex, 1, 1, item.values.length).setValues([item.values]);
    });

    if (appendRows.length > 0) {
      const startRow = this.metaSheet.getLastRow() + 1;
      this.metaSheet.getRange(startRow, 1, appendRows.length, appendRows[0].length).setValues(appendRows);
    }

    this._metaByRowIndex = metaByRowIndex;
    console.log(`[DEBUG] Applied RSS_Meta updates: ${Object.keys(targetRowIndices).length}`);
  }

  /**
   * Builds one RSS_Meta row.
   * @param {number} rowIndex
   * @param {Object} meta
   * @returns {Array<*>}
   * @private
   * @example
   * const row = handler._buildMetaRowValues(2, { etag: 'abc', lastModified: 'Mon, 01 Jan 2024 00:00:00 GMT', failureCount: 0, updatedAt: new Date() });
   */
  _buildMetaRowValues(rowIndex, meta) {
    return [
      rowIndex,
      meta.etag || '',
      meta.lastModified || '',
      parseInteger(meta.failureCount, 0),
      meta.updatedAt || ''
    ];
  }

  /**
   * Reads RSS_Meta data and returns a map keyed by RSS_Master rowIndex.
   * @returns {Object}
   * @private
   * @example
   * const meta = handler._getRssMetaByRowIndex();
   */
  _getRssMetaByRowIndex() {
    if (!this.metaSheet) {
      return {};
    }

    const lastRow = this.metaSheet.getLastRow();
    if (lastRow < 2) {
      return {};
    }

    const lastCol = Math.max(this.metaSheet.getLastColumn(), 5);
    const values = this.metaSheet.getRange(2, 1, lastRow - 1, lastCol).getValues();
    const map = {};

    values.forEach((row, index) => {
      const key = parseInteger(row[0], NaN);
      if (isNaN(key)) return;

      map[key] = {
        etag: row[1] || '',
        lastModified: row[2] || '',
        failureCount: parseInteger(row[3], 0),
        updatedAt: row[4] || '',
        metaRowIndex: index + 2
      };
    });

    return map;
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
