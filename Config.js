/**
 * Config Class
 * Handles script properties and configuration validation.
 * @class
 * @example
 * const config = new Config();
 */
class Config {
  /**
   * Reads script properties for required configuration keys.
   * @example
   * const config = new Config();
   */
  constructor() {
    const props = PropertiesService.getScriptProperties().getProperties();
    this.SPREADSHEET_ID = props.SPREADSHEET_ID;
    this.SHEET_NAME_RSS_MASTER = props.SHEET_NAME_RSS_MASTER;
    this.SHEET_NAME_TECH_BLOG = props.SHEET_NAME_TECH_BLOG;

    const rawSkipStart = parseInteger(props.SKIP_HOURLY_START, 1);
    const rawSkipEnd = parseInteger(props.SKIP_HOURLY_END, 8);
    this.SKIP_HOURLY_START = Math.min(23, Math.max(0, rawSkipStart));
    this.SKIP_HOURLY_END = Math.min(23, Math.max(0, rawSkipEnd));
  }

  /**
   * Validates that all necessary properties are set.
   * @returns {boolean} True if valid, false otherwise.
   * @example
   * if (!config.isValid()) return;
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
