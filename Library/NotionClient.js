/**
 * NotionClient Class
 * Handles Notion API interactions for creating and updating pages.
 * @class
 * @example
 * const client = new NotionClient({ apiKey: "YOUR_KEY", databaseId: "DB_ID" });
 */
class NotionClient {
  /**
   * @param {Object} options
   * @param {string} options.apiKey - Notion Integration Token
   * @param {string} options.databaseId - Target Database ID
   * @example
   * const client = new NotionClient({ apiKey: "YOUR_KEY", databaseId: "DB_ID" });
   */
  constructor(options = {}) {
    this.apiKey =
      options.apiKey ||
      PropertiesService.getScriptProperties().getProperty("NOTION_API_KEY");
    this.databaseId =
      options.databaseId ||
      PropertiesService.getScriptProperties().getProperty("NOTION_DATABASE_ID");
    this.apiVersion = "2022-06-28";
    this.endpoint = "https://api.notion.com/v1/pages";

    if (!this.apiKey) {
      throw new Error("Notion API Key is required");
    }
  }

  /**
   * オプションとスクリプトプロパティを考慮してNotionClientを生成する。
   * APIキーが存在しない場合はnullを返す。
   * @param {Object} options
   * @returns {NotionClient|null}
   * @example
   * const client = NotionClient.createFromOptions({ notionApiKey: "YOUR_KEY" });
   */
  static createFromOptions(options = {}) {
    const apiKey =
      options.notionApiKey ||
      options.apiKey ||
      PropertiesService.getScriptProperties().getProperty("NOTION_API_KEY");
    const databaseId =
      options.notionDatabaseId ||
      options.databaseId ||
      PropertiesService.getScriptProperties().getProperty("NOTION_DATABASE_ID");

    if (!apiKey) {
      return null;
    }

    return new NotionClient({ apiKey, databaseId });
  }

  /**
   * Creates a new page in Notion database.
   * @param {Object} article - Article data { url, title, summary: [], tags: [] }
   * @returns {string} Created page ID
   * @example
   * const id = client.createPage({ url: "https://example.com", title: "Title", summary: [], tags: [] });
   */
  createPage(article) {
    if (!this.databaseId) {
      throw new Error("Notion Database ID is required");
    }
    const payload = this._buildPayload(article);
    return this._callAPI(payload);
  }

  /**
   * Builds the API payload.
   * @private
   * @example
   * const payload = client._buildPayload({ url: "https://example.com", title: "Title", summary: [], tags: [] });
   */
  _buildPayload(article) {
    // Build content blocks
    const children = [
      {
        object: "block",
        type: "heading_2",
        heading_2: {
          rich_text: [{ type: "text", text: { content: "要約" } }],
        },
      },
    ];

    // Add summary bullet points
    if (article.summary && article.summary.length > 0) {
      article.summary.forEach((item) => {
        children.push({
          object: "block",
          type: "bulleted_list_item",
          bulleted_list_item: {
            rich_text: [{ type: "text", text: { content: item } }],
          },
        });
      });
    }

    // Add source link
    children.push({
      object: "block",
      type: "divider",
      divider: {},
    });
    children.push({
      object: "block",
      type: "paragraph",
      paragraph: {
        rich_text: [
          { type: "text", text: { content: "元記事: " } },
          {
            type: "text",
            text: { content: article.url, link: { url: article.url } },
          },
        ],
      },
    });

    return {
      parent: { database_id: this.databaseId },
      properties: {
        Name: {
          title: [{ text: { content: article.title } }],
        },
        URL: {
          url: article.url,
        },
        Tags: {
          multi_select: (article.tags || []).map((tag) => ({ name: tag })),
        },
      },
      children: children,
    };
  }

  /**
   * Calls Notion API.
   * @private
   * @example
   * const id = client._callAPI(payload);
   */
  _callAPI(payload) {
    const options = {
      method: "post",
      headers: {
        Authorization: "Bearer " + this.apiKey,
        "Content-Type": "application/json",
        "Notion-Version": this.apiVersion,
      },
      payload: JSON.stringify(payload),
      muteHttpExceptions: true,
    };

    const response = UrlFetchApp.fetch(this.endpoint, options);
    const status = response.getResponseCode();
    const responseText = response.getContentText();

    let responseData = null;
    try {
      responseData = JSON.parse(responseText);
    } catch (e) {
      responseData = null;
    }

    if (status < 200 || status >= 300) {
      const message = responseData && responseData.message
        ? responseData.message
        : responseText.substring(0, 200);
      throw new Error("Notion API Error: HTTP " + status + " - " + message);
    }

    if (!responseData) {
      throw new Error("Notion API Error: empty response body");
    }

    if (responseData.object === "error") {
      throw new Error("Notion API Error: " + responseData.message);
    }

    return responseData.id;
  }

  /**
   * Sets the target database ID.
   * @param {string} databaseId
   * @returns {void}
   * @example
   * client.setDatabaseId("DB_ID");
   */
  setDatabaseId(databaseId) {
    this.databaseId = databaseId;
  }
}
