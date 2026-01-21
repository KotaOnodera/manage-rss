/**
 * NotionClient Class
 * Handles Notion API interactions for creating and updating pages.
 * @class
 */
class NotionClient {
  /**
   * @param {Object} options
   * @param {string} options.apiKey - Notion Integration Token
   * @param {string} options.databaseId - Target Database ID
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
    if (status < 200 || status >= 300) {
      throw new Error("Notion API Error: HTTP " + status);
    }
    const responseData = JSON.parse(response.getContentText());

    if (responseData.object === "error") {
      throw new Error("Notion API Error: " + responseData.message);
    }

    return responseData.id;
  }

  /**
   * Sets the target database ID.
   * @param {string} databaseId
   */
  setDatabaseId(databaseId) {
    this.databaseId = databaseId;
  }
}
