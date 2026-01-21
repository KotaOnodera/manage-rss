/**
 * RSSFetcher Class
 * Handles fetching and parsing of RSS feeds.
 */
class RSSFetcher {
    constructor() { }

    /**
     * Fetches new items from the RSS feed.
     * @param {string} url RSS URL.
     * @param {Date} lastUpdated Last updated timestamp.
     * @returns {Array<Object>} Array of new items.
     */
    fetchNewItems(url, lastUpdated) {
        const items = [];
        try {
            const response = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
            const status = response.getResponseCode();
            if (status < 200 || status >= 300) {
                console.warn(`[WARN] RSS Fetch Error (${url}): HTTP ${status}`);
                return items;
            }
            const xml = XmlService.parse(response.getContentText());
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

            for (const entry of entries) {
                const parsed = this._parseEntry(entry, isAtom);
                if (!parsed) continue;
                const { title, link, pubDateObj, summary } = parsed;

                const safeSummary = summary ? this.cleanAndTruncateText(summary, 50) : '';

                if (isNaN(pubDateObj.getTime())) continue;

                if (pubDateObj > lastUpdated) {
                    items.push({
                        title: title,
                        link: link,
                        date: pubDateObj,
                        summary: safeSummary
                    });
                }
            }
        } catch (e) {
            console.warn(`[DEBUG] RSS Fetch/Parse Error (${url}): ${e.toString()}`);
        }
        return items;
    }

    /**
     * Cleans HTML tags and truncates text.
     * @param {string} html HTML content.
     * @param {number} maxLength Max length of text.
     * @returns {string} Cleaned and truncated text.
     */
    cleanAndTruncateText(html, maxLength) {
        if (!html) return '';
        let text = html.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '');
        text = text.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"');
        text = text.replace(/\s+/g, ' ').trim();
        if (text.length > maxLength) {
            return text.substring(0, maxLength) + '...';
        }
        return text;
    }

    /**
     * Parses an RSS/Atom entry into a normalized object.
     * @param {GoogleAppsScript.XML_Service.Element} entry
     * @param {boolean} isAtom
     * @returns {{title: string, link: string, pubDateObj: Date, summary: string}|null}
     * @private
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
