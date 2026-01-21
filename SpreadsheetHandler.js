/**
 * SpreadsheetHandler Class
 * Handles interactions with the Google Spreadsheet.
 */
class SpreadsheetHandler {
    /**
     * @param {Config} config
     */
    constructor(config) {
        this.config = config;
        this.ss = null;
        this.rssSheet = null;
        this.techBlogSheet = null;
    }

    /**
     * Opens the spreadsheet and gets the sheets.
     * @returns {boolean} True if successful, false otherwise.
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
     */
    getRSSData() {
        if (!this.rssSheet) {
            console.error('[ERROR] RSS sheet is not initialized.');
            return [];
        }
        const lastRow = this.rssSheet.getLastRow();
        if (lastRow < 2) {
            console.warn('[WARN] RSS_Master is empty.');
            return [];
        }

        // A列(有効)〜H列(アイコンURL)まで取得
        const rssDataRange = this.rssSheet.getRange(2, 1, lastRow - 1, 8);
        const rssData = rssDataRange.getValues();
        console.log(`[DEBUG] RSS Data Rows: ${rssData.length}`);

        return rssData.map((row, index) => ({
            rowIndex: index + 2, // 1-based row index in sheet
            isEnabled: row[0],
            frequency: row[1],
            siteName: row[2],
            rssUrl: row[3],
            tagInfo: row[4],
            lastUpdatedStr: row[5],
            webhookUrlStr: row[6],
            iconUrl: row[7]
        }));
    }

    /**
     * Updates the Last Updated time for a specific row.
     * @param {number} rowIndex Row index in the sheet.
     * @param {Date} date New date.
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
     * Appends a log entry to the Tech Blog sheet.
     * @param {Object} item RSS item.
     * @param {string} siteName Site name.
     * @param {Date} now Current timestamp.
     */
    appendLog(item, siteName, now) {
        if (!this.techBlogSheet) {
            console.error('[ERROR] Tech_Blog sheet is not initialized.');
            return;
        }
        this.techBlogSheet.appendRow([
            item.title,
            item.link,
            siteName,
            now,
            item.date
        ]);
    }

    /**
     * Gets a sheet by name with error handling.
     * @param {string} sheetName
     * @returns {GoogleAppsScript.Spreadsheet.Sheet|null}
     * @private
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
