/**
 * RSSFetcher Class
 * Handles fetching and parsing of RSS feeds.
 * @class
 * @example
 * const fetcher = new RSSFetcher();
 */
class RSSFetcher {
  /**
   * @example
   * const fetcher = new RSSFetcher();
   */
  constructor() {}

  /**
   * Fetches new items from the RSS feed.
   * @param {string} url RSS URL.
   * @param {Date} lastUpdated Last updated timestamp.
   * @param {Object} [options]
   * @returns {Array<Object>} Array of new items.
   * @example
   * const items = fetcher.fetchNewItems("https://example.com/feed.xml", new Date(0));
   */
  fetchNewItems(url, lastUpdated, options) {
    const result = this.fetchFeedData(url, lastUpdated, options);
    return result.items || [];
  }

  /**
   * Fetches RSS feed data with conditional headers.
   * @param {string} url RSS URL.
   * @param {Date} lastUpdated Last updated timestamp.
   * @param {Object} [options]
   * @param {string} [options.etag]
   * @param {string} [options.lastModified]
   * @returns {{items: Array<Object>, status: number|null, etag: string, lastModified: string, notModified: boolean, error: string|null}}
   * @example
   * const result = fetcher.fetchFeedData("https://example.com/feed.xml", new Date(0), { etag: "etag" });
   */
  fetchFeedData(url, lastUpdated, options) {
    const result = {
      items: [],
      status: null,
      etag: options && options.etag ? options.etag : '',
      lastModified: options && options.lastModified ? options.lastModified : '',
      notModified: false,
      error: null
    };

    if (!url) {
      result.error = 'missing_url';
      return result;
    }

    const since = normalizeDate(lastUpdated);
    const headers = {};
    if (options && options.etag) {
      headers['If-None-Match'] = options.etag;
    }
    if (options && options.lastModified) {
      headers['If-Modified-Since'] = options.lastModified;
    }

    try {
      const response = UrlFetchApp.fetch(url, {
        muteHttpExceptions: true,
        followRedirects: true,
        headers: headers
      });
      const status = response.getResponseCode();
      result.status = status;

      const responseHeaders = response.getHeaders();
      const responseEtag = responseHeaders.ETag || responseHeaders.Etag || responseHeaders.etag;
      const responseLastModified = responseHeaders['Last-Modified'] || responseHeaders['last-modified'] || responseHeaders.LastModified;

      if (responseEtag) {
        result.etag = responseEtag;
      }
      if (responseLastModified) {
        result.lastModified = responseLastModified;
      }

      if (status === 304) {
        result.notModified = true;
        return result;
      }

      if (status < 200 || status >= 300) {
        result.error = `http_${status}`;
        console.warn(`[WARN] RSS Fetch Error (${url}): HTTP ${status}`);
        return result;
      }

      const parsed = this._parseItemsDetailed(response.getContentText(), since);
      if (parsed.error) {
        result.error = parsed.error;
        return result;
      }

      result.items = parsed.items || [];
      return result;
    } catch (e) {
      result.error = 'fetch_error';
      console.warn(`[DEBUG] RSS Fetch/Parse Error (${url}): ${e.toString()}`);
      return result;
    }
  }

  /**
   * Parses RSS/Atom XML text and returns items newer than lastUpdated.
   * @param {string} xmlText RSS/Atom XML string.
   * @param {Date} lastUpdated Last updated timestamp.
   * @returns {Array<Object>} Array of new items.
   * @example
   * const items = fetcher.parseItemsFromXml("<rss>...</rss>", new Date(0));
   */
  parseItemsFromXml(xmlText, lastUpdated) {
    const parsed = this._parseItemsDetailed(xmlText, lastUpdated);
    return parsed.items || [];
  }

  /**
   * Parses RSS/Atom XML text with error reporting.
   * @param {string} xmlText RSS/Atom XML string.
   * @param {Date} lastUpdated Last updated timestamp.
   * @returns {{items: Array<Object>, error: string|null}}
   * @private
   * @example
   * const parsed = fetcher._parseItemsDetailed("<rss>...</rss>", new Date(0));
   */
  _parseItemsDetailed(xmlText, lastUpdated) {
    const result = { items: [], error: null };
    if (!xmlText) return result;

    const since = normalizeDate(lastUpdated);
    let xml;
    try {
      xml = XmlService.parse(xmlText);
    } catch (e) {
      console.warn(`[WARN] RSS Parse Error: ${e.toString()}`);
      result.error = 'parse_error';
      return result;
    }

    const root = xml.getRootElement();
    let entries = [];
    let isAtom = false;

    const channel = root.getChild('channel');
    if (channel) {
      entries = channel.getChildren('item');
    } else {
      const ns = root.getNamespace();
      entries = root.getChildren('entry', ns);
      isAtom = true;
    }

    // Support RSS 2.0 and Atom feeds with a single parsing path.
    for (const entry of entries) {
      const parsed = this._parseEntry(entry, isAtom);
      if (!parsed) continue;
      const title = parsed.title || '';
      const link = parsed.link || '';
      const pubDateObj = parsed.pubDateObj;
      const summary = parsed.summary || '';

      if (!pubDateObj || isNaN(pubDateObj.getTime())) continue;

      if (pubDateObj > since) {
        const safeSummary = summary ? cleanAndTruncateText(summary, 50) : '';
        result.items.push({
          title: title,
          link: link,
          date: pubDateObj,
          summary: safeSummary
        });
      }
    }

    return result;
  }

  /**
   * Cleans HTML tags and truncates text.
   * @param {string} html HTML content.
   * @param {number} maxLength Max length of text.
   * @returns {string} Cleaned and truncated text.
   * @example
   * const text = fetcher.cleanAndTruncateText("<p>Hello</p>", 10);
   */
  cleanAndTruncateText(html, maxLength) {
    // Delegate to shared utility to keep formatting consistent.
    return cleanAndTruncateText(html, maxLength);
  }

  /**
   * Parses an RSS/Atom entry into a normalized object.
   * @param {GoogleAppsScript.XML_Service.Element} entry
   * @param {boolean} isAtom
   * @returns {{title: string, link: string, pubDateObj: Date, summary: string}|null}
   * @private
   * @example
   * const parsed = fetcher._parseEntry(entry, false);
   */
  _parseEntry(entry, isAtom) {
    if (!entry) return null;
    if (!isAtom) {
      // RSS 2.0
      const title = entry.getChildText('title') || '';
      const link = entry.getChildText('link') || '';
      const pubDateStr = entry.getChildText('pubDate') || entry.getChildText('date') || '';
      const pubDateObj = new Date(pubDateStr);
      const summary = entry.getChildText('description') || '';
      return { title, link, pubDateObj, summary };
    }

    // Atom
    const ns = entry.getNamespace();
    const title = entry.getChildText('title', ns) || '';
    const linkElem = entry.getChild('link', ns);
    const link = linkElem && linkElem.getAttribute('href') ? linkElem.getAttribute('href').getValue() : '';
    const publishedStr = entry.getChildText('published', ns) || entry.getChildText('updated', ns) || '';
    const pubDateObj = new Date(publishedStr);
    const summary = entry.getChildText('summary', ns) || entry.getChildText('content', ns) || '';
    return { title, link, pubDateObj, summary };
  }
}
