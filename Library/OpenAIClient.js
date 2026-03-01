/**
 * OpenAIClient Class
 * Handles OpenAI API interactions for text summarization and tag generation.
 * @class
 * @example
 * const client = new OpenAIClient({ apiKey: "YOUR_KEY" });
 */
class OpenAIClient {
  /**
   * @param {Object} options
   * @param {string} options.apiKey - OpenAI API Key
   * @param {string} [options.model='gpt-5.2'] - Model name
   * @param {number} [options.maxCompletionTokens=2000] - Max completion tokens
   * @param {number} [options.temperature=0.3] - Temperature
   * @example
   * const client = new OpenAIClient({ apiKey: "YOUR_KEY", model: "gpt-5.2" });
   */
  constructor(options = {}) {
    this.apiKey = options.apiKey || PropertiesService.getScriptProperties().getProperty('OPENAI_API_KEY');
    this.model = options.model || 'gpt-5.2';
    this.maxCompletionTokens = options.maxCompletionTokens || options.maxTokens || 2000;
    this.temperature = options.temperature || 0.3;
    this.endpoint = 'https://api.openai.com/v1/chat/completions';

    if (!this.apiKey) {
      throw new Error('OpenAI API Key is required');
    }
  }

  /**
   * Generates summary and tags for article content.
   * @param {string} url - Article URL
   * @param {string} content - Article content
   * @returns {Object} { title, summary: [], tags: [] }
   * @example
   * const result = client.summarizeArticle("https://example.com", "content...");
   */
  summarizeArticle(url, content) {
    const prompt = this._buildPrompt(url, content);
    const response = this._callAPI(prompt);
    return this._parseResponse(response, url);
  }

  /**
   * Builds the prompt for summarization.
   * @private
   * @example
   * const prompt = client._buildPrompt("https://example.com", "content...");
   */
  _buildPrompt(url, content) {
    return `# Role
You are an expert Technical Writer specializing in summarizing technical articles for Japanese engineers.

# Task
Analyze the following article content and provide:
1. The article title (extracted from content)
2. A summary in 3-5 bullet points (in Japanese)
3. 3-7 relevant tags (in Japanese)

# Constraints
1. **Language:** Output strictly in **Japanese**.
2. **Summary Format:** 3-5 bullet points focusing on technical challenges, solutions, and key takeaways.
3. **Tags:** Generate 3-7 concise tags that categorize the article's main topics.
4. **Output Format:** JSON with the following structure:
   {"title": "記事タイトル", "summary": ["要点1", "要点2", "要点3"], "tags": ["タグ1", "タグ2", "タグ3"]}

# Target URL
${url}

# Article Content
${content.substring(0, 12000)}`;
  }

  /**
   * Calls OpenAI API.
   * @private
   * @example
   * const responseText = client._callAPI("prompt");
   */
  _callAPI(prompt) {
    const payload = {
      model: this.model,
      messages: [
        { role: 'system', content: 'You are an expert Technical Writer. Always respond in Japanese.' },
        { role: 'user', content: prompt }
      ],
      max_completion_tokens: this.maxCompletionTokens,
      temperature: this.temperature,
      response_format: { type: 'json_object' }
    };

    const options = {
      method: 'post',
      headers: {
        'Authorization': 'Bearer ' + this.apiKey,
        'Content-Type': 'application/json'
      },
      payload: JSON.stringify(payload),
      muteHttpExceptions: true
    };

    const response = UrlFetchApp.fetch(this.endpoint, options);
    const status = response.getResponseCode();
    const responseText = response.getContentText();

    let responseData = null;
    try {
      responseData = JSON.parse(responseText);
    } catch (e) {
      throw new Error('OpenAI API Error: invalid JSON response');
    }

    if (status < 200 || status >= 300) {
      const message = responseData && responseData.error && responseData.error.message
        ? responseData.error.message
        : responseText.substring(0, 200);
      throw new Error('OpenAI API Error: HTTP ' + status + ' - ' + message);
    }

    if (responseData.error) {
      throw new Error('OpenAI API Error: ' + responseData.error.message);
    }

    if (!responseData.choices || responseData.choices.length === 0) {
      throw new Error('OpenAI API Error: empty response choices');
    }
    const message = responseData.choices[0].message;
    if (!message || !message.content) {
      throw new Error('OpenAI API Error: missing response content');
    }

    return message.content;
  }

  /**
   * Parses API response.
   * @private
   * @example
   * const result = client._parseResponse('{"title":"t"}', "https://example.com");
   */
  _parseResponse(responseText, url) {
    try {
      const result = JSON.parse(responseText);
      const summary = Array.isArray(result.summary)
        ? result.summary
        : (result.summary ? [String(result.summary)] : []);
      const tags = Array.isArray(result.tags)
        ? result.tags
        : (result.tags ? [String(result.tags)] : []);
      return {
        url: url,
        title: result.title || 'タイトル不明',
        summary: summary,
        tags: tags
      };
    } catch (e) {
      console.error('Failed to parse OpenAI response:', e);
      return {
        url: url,
        title: 'タイトル不明',
        summary: [],
        tags: []
      };
    }
  }
}
