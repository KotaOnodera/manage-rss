/**
 * Config Class
 * Handles script properties and configuration validation.
 */
class Config {
    constructor() {
        const props = PropertiesService.getScriptProperties().getProperties();
        this.SPREADSHEET_ID = props.SPREADSHEET_ID;
        this.SHEET_NAME_RSS_MASTER = props.SHEET_NAME_RSS_MASTER;
        this.SHEET_NAME_TECH_BLOG = props.SHEET_NAME_TECH_BLOG;
    }

    /**
     * Validates that all necessary properties are set.
     * @returns {boolean} True if valid, false otherwise.
     */
    isValid() {
        if (!this.SPREADSHEET_ID || !this.SHEET_NAME_RSS_MASTER || !this.SHEET_NAME_TECH_BLOG) {
            console.error('[ERROR] Script properties are missing.');
            return false;
        }
        return true;
    }
}
