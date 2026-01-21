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
        const missing = [];
        if (!this.SPREADSHEET_ID) missing.push('SPREADSHEET_ID');
        if (!this.SHEET_NAME_RSS_MASTER) missing.push('SHEET_NAME_RSS_MASTER');
        if (!this.SHEET_NAME_TECH_BLOG) missing.push('SHEET_NAME_TECH_BLOG');
        if (missing.length > 0) {
            console.error(`[ERROR] Script properties are missing: ${missing.join(', ')}`);
            return false;
        }
        return true;
    }
}
