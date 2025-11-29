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
        let payload;

        if (iconUrl && iconUrl.startsWith('http')) {
            // Card V2形式
            const widgets = [];

            widgets.push({
                textParagraph: {
                    text: `<a href="${item.link}">${item.title}</a>`
                }
            });

            if (tagInfo && tagInfo.toString().trim() !== "") {
                widgets.push({
                    textParagraph: {
                        text: `<b>${tagInfo}</b>`
                    }
                });
            }

            if (item.summary) {
                widgets.push({
                    textParagraph: {
                        text: `<font color="#808080">${item.summary}</font>`
                    }
                });
            }

            payload = JSON.stringify({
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
        } else {
            // Text形式
            let text = `*${siteName}* の新着記事\n<${item.link}|${item.title}>`;

            if (tagInfo && tagInfo.toString().trim() !== "") {
                text += `\n[${tagInfo}]`;
            }

            if (item.summary) {
                text += `\n${item.summary}`;
            }
            payload = JSON.stringify({ text: text });
        }

        const options = {
            method: 'post',
            contentType: 'application/json',
            payload: payload,
            muteHttpExceptions: true
        };

        webhooks.forEach(url => {
            try {
                UrlFetchApp.fetch(url, options);
                Utilities.sleep(100);
            } catch (e) {
                console.error(`[ERROR] Failed to send to chat: ${e.message}`);
            }
        });
    }
}
