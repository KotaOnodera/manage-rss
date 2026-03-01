/**
 * Utility helpers shared across the project.
 */

/**
 * Safely parses an integer from a value.
 * @param {*} value
 * @param {number} defaultValue
 * @returns {number}
 * @example
 * const count = parseInteger("3", 0);
 */
function parseInteger(value, defaultValue) {
  if (value === null || value === undefined || value === '') return defaultValue;
  const parsed = parseInt(value, 10);
  return isNaN(parsed) ? defaultValue : parsed;
}

/**
 * Normalizes a date-like value into a valid Date.
 * Invalid values return the Unix epoch.
 * @param {string|Date} dateValue
 * @returns {Date}
 * @example
 * const normalized = normalizeDate("2024-01-01T00:00:00Z");
 */
function normalizeDate(dateValue) {
  if (!dateValue) return new Date(0);
  const date = dateValue instanceof Date ? dateValue : new Date(dateValue);
  if (isNaN(date.getTime())) return new Date(0);
  return date;
}

/**
 * Parses a webhook cell value into a deduped URL array.
 * @param {string|Array<string>} webhookUrlStr
 * @returns {Array<string>}
 * @example
 * const urls = parseWebhookUrls("https://a.example, https://b.example");
 */
function parseWebhookUrls(webhookUrlStr) {
  if (!webhookUrlStr) return [];
  const raw = Array.isArray(webhookUrlStr)
    ? webhookUrlStr
    : webhookUrlStr.toString().split(',');
  const urls = raw
    .map(value => (value ? value.toString().trim() : ''))
    .filter(value => /^https?:\/\//.test(value));

  const seen = {};
  const deduped = [];
  urls.forEach(url => {
    if (!seen[url]) {
      seen[url] = true;
      deduped.push(url);
    }
  });
  return deduped;
}

/**
 * Strips HTML tags from a string while preserving simple line breaks.
 * @param {string} html
 * @returns {string}
 * @example
 * const text = stripHtmlTags("<p>Hello<br>world</p>");
 */
function stripHtmlTags(html) {
  if (!html) return '';
  let text = html.replace(/<br\s*\/?>/gi, ' ');
  text = text.replace(/<[^>]+>/g, ' ');
  return text;
}

/**
 * Decodes common HTML entities into plain text.
 * @param {string} text
 * @returns {string}
 * @example
 * const decoded = decodeHtmlEntities("Tom &amp; Jerry");
 */
function decodeHtmlEntities(text) {
  if (!text) return '';
  return text
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/gi, "'");
}

/**
 * Collapses whitespace into single spaces.
 * @param {string} text
 * @returns {string}
 * @example
 * const normalized = normalizeWhitespace("Hello   world");
 */
function normalizeWhitespace(text) {
  if (!text) return '';
  return text.replace(/\s+/g, ' ').trim();
}

/**
 * Truncates text to a maximum length.
 * @param {string} text
 * @param {number} maxLength
 * @param {string} [suffix="..."]
 * @returns {string}
 * @example
 * const shortText = truncateText("Hello world", 5);
 */
function truncateText(text, maxLength, suffix) {
  if (!text) return '';
  const limit = typeof maxLength === 'number' ? maxLength : 0;
  const ending = typeof suffix === 'string' ? suffix : '...';
  if (limit > 0 && text.length > limit) {
    return text.substring(0, limit) + ending;
  }
  return text;
}

/**
 * Cleans HTML and truncates to a short summary.
 * @param {string} html
 * @param {number} maxLength
 * @returns {string}
 * @example
 * const summary = cleanAndTruncateText("<p>Hello</p>", 10);
 */
function cleanAndTruncateText(html, maxLength) {
  const cleaned = normalizeWhitespace(decodeHtmlEntities(stripHtmlTags(html)));
  return truncateText(cleaned, maxLength, '...');
}

/**
 * Extracts readable text from HTML for summarization.
 * @param {string} html
 * @returns {string}
 * @example
 * const text = extractMainTextFromHtml("<article>Hi&nbsp;there</article>");
 */
function extractMainTextFromHtml(html) {
  return normalizeWhitespace(decodeHtmlEntities(stripHtmlTags(html)));
}

/**
 * Filters duplicate items based on URL and updates the URL set.
 * @param {Array<Object>} items RSS items.
 * @param {Object} urlSet Map of existing URLs.
 * @returns {{items: Array<Object>, duplicateCount: number}}
 * @example
 * const result = dedupeItemsByUrl([{ link: "https://a" }, { link: "https://a" }], {});
 */
function dedupeItemsByUrl(items, urlSet) {
  const result = { items: [], duplicateCount: 0 };
  const set = urlSet || {};
  if (!items || items.length === 0) return result;

  items.forEach(item => {
    const link = item && item.link ? item.link.toString().trim() : '';
    if (link && set[link]) {
      result.duplicateCount += 1;
      return;
    }
    if (link) {
      set[link] = true;
    }
    result.items.push(item);
  });

  return result;
}

/**
 * Gets the latest date from RSS items.
 * @param {Array<Object>} items RSS items.
 * @returns {Date|null}
 * @example
 * const maxDate = getMaxItemDate([{ date: new Date("2024-01-01") }]);
 */
function getMaxItemDate(items) {
  if (!items || items.length === 0) return null;
  let maxDate = null;
  items.forEach(item => {
    if (!item || !item.date) return;
    const date = item.date instanceof Date ? item.date : new Date(item.date);
    if (isNaN(date.getTime())) return;
    if (!maxDate || date > maxDate) {
      maxDate = date;
    }
  });
  return maxDate;
}

/**
 * Builds a Tech_Blog sheet row from an RSS item.
 * @param {Object} item RSS item.
 * @param {string} siteName Site name.
 * @param {Date} now Current timestamp.
 * @returns {Array<*>} Row values for Tech_Blog sheet.
 * @example
 * const row = buildLogRow({ title: "A", link: "https://a", date: new Date() }, "Site", new Date());
 */
function buildLogRow(item, siteName, now) {
  const safeItem = item || {};
  return [
    safeItem.title || '',
    safeItem.link || '',
    siteName || '',
    now,
    safeItem.date || ''
  ];
}
