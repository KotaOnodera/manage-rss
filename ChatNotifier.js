/**
 * ChatNotifier Class
 * Handles sending notifications to Google Chat.
 * @class
 * @example
 * const notifier = new ChatNotifier();
 */
class ChatNotifier {
  /**
   * @example
   * const notifier = new ChatNotifier();
   */
  constructor() {}

  /**
   * Sends a message to Google Chat.
   * @param {Array<string>} webhooks Array of webhook URLs.
   * @param {Object} item RSS item.
   * @param {string} siteName Site name.
   * @param {string} iconUrl Icon URL.
   * @param {string} tagInfo Tag information.
   * @returns {void}
   * @example
   * notifier.post(["https://chat.googleapis.com/..."], { title: "Hello", link: "https://example.com" }, "Example", "", "Tech");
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

    const requests = [];
    webhooks.forEach(url => {
      if (!url || !url.toString().startsWith('http')) {
        console.warn('[WARN] Invalid webhook URL skipped.');
        return;
      }
      requests.push({
        url: url,
        method: 'post',
        contentType: 'application/json',
        payload: payload,
        muteHttpExceptions: true
      });
    });

    if (requests.length === 0) {
      console.warn('[WARN] No valid webhook URLs provided.');
      return;
    }

    this._sendRequests(requests);
  }

  /**
   * Sends requests to Google Chat using fetchAll when possible.
   * @param {Array<Object>} requests
   * @returns {void}
   * @private
   * @example
   * notifier._sendRequests([{ url: "https://chat.googleapis.com/...", method: "post" }]);
   */
  _sendRequests(requests) {
    if (!requests || requests.length === 0) return;

    if (requests.length === 1) {
      const request = requests[0];
      const response = UrlFetchApp.fetch(request.url, request);
      this._logNonSuccess(request.url, response);
      return;
    }

    const responses = UrlFetchApp.fetchAll(requests);
    responses.forEach((response, index) => {
      this._logNonSuccess(requests[index].url, response);
    });
  }

  /**
   * Logs non-success HTTP responses.
   * @param {string} url
   * @param {GoogleAppsScript.URL_Fetch.HTTPResponse} response
   * @returns {void}
   * @private
   * @example
   * notifier._logNonSuccess("https://chat.googleapis.com/...", response);
   */
  _logNonSuccess(url, response) {
    const status = response.getResponseCode();
    if (status < 200 || status >= 300) {
      console.warn(`[WARN] Chat webhook error (${url}): HTTP ${status}`);
    }
  }

  /**
   * Builds a payload for Google Chat.
   * @param {Object} item RSS item.
   * @param {string} siteName Site name.
   * @param {string} iconUrl Icon URL.
   * @param {string} tagInfo Tag information.
   * @returns {string|null} JSON payload.
   * @private
   * @example
   * const payload = notifier._buildPayload({ title: "Hello", link: "https://example.com" }, "Example", "", "");
   */
  _buildPayload(item, siteName, iconUrl, tagInfo) {
    if (!item) return null;
    const title = item.title || '(no title)';
    const link = item.link || '';
    const summary = item.summary || '';

    // Prefer cards when an icon URL is available.
    if (iconUrl && iconUrl.startsWith('http')) {
      return this._buildCardPayload(title, link, summary, siteName, iconUrl, tagInfo);
    }
    return this._buildTextPayload(title, link, summary, siteName, tagInfo);
  }

  /**
   * Builds a card payload for Google Chat.
   * @private
   * @example
   * const payload = notifier._buildCardPayload("Title", "https://example.com", "", "Example", "https://example.com/icon.png", "");
   */
  _buildCardPayload(title, link, summary, siteName, iconUrl, tagInfo) {
    const widgets = [{
      textParagraph: {
        text: `<a href="${link}">${title}</a>`
      }
    }];

    if (tagInfo && tagInfo.toString().trim() !== '') {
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
            imageType: 'CIRCLE'
          },
          sections: [{
            widgets: widgets
          }]
        }
      }]
    });
  }

  /**
   * Builds a text payload for Google Chat.
   * @private
   * @example
   * const payload = notifier._buildTextPayload("Title", "https://example.com", "", "Example", "");
   */
  _buildTextPayload(title, link, summary, siteName, tagInfo) {
    let text = `*${siteName}* の新着記事\n<${link}|${title}>`;
    if (tagInfo && tagInfo.toString().trim() !== '') {
      text += `\n[${tagInfo}]`;
    }
    if (summary) {
      text += `\n${summary}`;
    }
    return JSON.stringify({ text: text });
  }
}
