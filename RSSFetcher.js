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
            const response = UrlFetchApp.fetch(url);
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
                let title, link, pubDateObj, summary = '';

                if (!isAtom) {
                    // RSS 2.0
                    title = entry.getChildText('title');
                    link = entry.getChildText('link');
                    const pubDateStr = entry.getChildText('pubDate') || entry.getChildText('date');
                    pubDateObj = new Date(pubDateStr);
                    summary = entry.getChildText('description');
                } else {
                    // Atom
                    const ns = entry.getNamespace();
                    title = entry.getChildText('title', ns);
                    const linkElem = entry.getChild('link', ns);
                    link = linkElem ? linkElem.getAttribute('href').getValue() : '';
                    const publishedStr = entry.getChildText('published', ns) || entry.getChildText('updated', ns);
                    pubDateObj = new Date(publishedStr);
                    summary = entry.getChildText('summary', ns) || entry.getChildText('content', ns);
                }

                if (summary) {
                    summary = this.cleanAndTruncateText(summary, 50);
                } else {
                    summary = '';
                }

                if (isNaN(pubDateObj.getTime())) continue;

                if (pubDateObj > lastUpdated) {
                    items.push({
                        title: title,
                        link: link,
                        date: pubDateObj,
                        summary: summary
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
}
