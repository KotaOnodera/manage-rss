/**
 * ChatNotifier Class
 * Handles sending notifications to Google Chat.
 */
class ChatNotifier {
    constructor() { }

    /**
     * Sends a message to Google Chat.
     * @param {Array<string>} webhooks Array of webhook URLs.
     * @param {Object} item RSS item.
     * @param {string} siteName Site name.
     * @param {string} iconUrl Icon URL.
     * @param {string} tagInfo Tag information.
     */
    post(webhooks, item, siteName, iconUrl, tagInfo) {
        if (!webhooks || webhooks.length === 0) {
            console.warn('[WARN] No webhook URLs provided.');
            return;
        }

        const payload = this._buildPayload(item, siteName, iconUrl, tagInfo);
        if (!payload) {
            console.warn('[WARN] Failed to build chat payload.');
            return;
        }

        const options = {
            method: 'post',
            contentType: 'application/json',
            payload: payload,
            muteHttpExceptions: true
        };

        webhooks.forEach(url => {
            try {
                if (!url || !url.toString().startsWith('http')) {
                    console.warn('[WARN] Invalid webhook URL skipped.');
                    return;
                }
                UrlFetchApp.fetch(url, options);
                Utilities.sleep(100);
            } catch (e) {
                console.error(`[ERROR] Failed to send to chat: ${e.message}`);
            }
        });
    }

    /**
     * Builds a payload for Google Chat.
     * @private
     */
    _buildPayload(item, siteName, iconUrl, tagInfo) {
        if (!item) return null;
        const title = item.title || '(no title)';
        const link = item.link || '';
        const summary = item.summary || '';

        if (iconUrl && iconUrl.startsWith('http')) {
            return this._buildCardPayload(title, link, summary, siteName, iconUrl, tagInfo);
        }
        return this._buildTextPayload(title, link, summary, siteName, tagInfo);
    }

    _buildCardPayload(title, link, summary, siteName, iconUrl, tagInfo) {
        const widgets = [{
            textParagraph: {
                text: `<a href="${link}">${title}</a>`
            }
        }];

        if (tagInfo && tagInfo.toString().trim() !== "") {
            widgets.push({
                textParagraph: {
                    text: `<b>${tagInfo}</b>`
                }
            });
        }

        if (summary) {
            widgets.push({
                textParagraph: {
                    text: `<font color="#808080">${summary}</font>`
                }
            });
        }

        return JSON.stringify({
            cardsV2: [{
                cardId: Utilities.getUuid(),
                card: {
                    header: {
                        title: siteName,
                        imageUrl: iconUrl,
                        imageType: "CIRCLE"
                    },
                    sections: [{
                        widgets: widgets
                    }]
                }
            }]
        });
    }

    _buildTextPayload(title, link, summary, siteName, tagInfo) {
        let text = `*${siteName}* の新着記事\n<${link}|${title}>`;
        if (tagInfo && tagInfo.toString().trim() !== "") {
            text += `\n[${tagInfo}]`;
        }
        if (summary) {
            text += `\n${summary}`;
        }
        return JSON.stringify({ text: text });
    }
}
