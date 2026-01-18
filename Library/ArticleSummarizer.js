/**
 * ArticleSummarizer Class
 * Main class for summarizing tech blog articles.
 * This class is designed to be used as a library.
 * @class
 */
class ArticleSummarizer {
  /**
   * @param {Object} options
   * @param {string} [options.openaiApiKey] - OpenAI API Key
   * @param {string} [options.model] - OpenAI model name
   */
  constructor(options = {}) {
    this.openaiClient = new OpenAIClient({
      apiKey: options.openaiApiKey,
      model: options.model,
    });
  }

  /**
   * Fetches and extracts main content from a URL.
   * @param {string} url - Article URL
   * @returns {string|null} Extracted content or null if failed
   */
  fetchContent(url) {
    try {
      const response = UrlFetchApp.fetch(url, {
        muteHttpExceptions: true,
        followRedirects: true,
      });

      if (response.getResponseCode() !== 200) {
        console.warn(
          "[ArticleSummarizer] HTTP Error: " + response.getResponseCode()
        );
        return null;
      }

      return this._extractMainContent(response.getContentText());
    } catch (e) {
      console.error("[ArticleSummarizer] Fetch error: " + e.message);
      return null;
    }
  }

  /**
   * Summarizes an article from URL.
   * @param {string} url - Article URL
   * @returns {Object} { url, title, summary: [], tags: [] }
   */
  summarize(url) {
    if (!url) {
      throw new Error("URL is required");
    }
    const content = this.fetchContent(url);
    if (!content) {
      throw new Error("Failed to fetch content from: " + url);
    }
    return this.openaiClient.summarizeArticle(url, content);
  }

  /**
   * Processes multiple URLs.
   * @param {Array<string>} urls - Array of article URLs
   * @param {Object} options
   * @param {number} [options.delayMs=1000] - Delay between requests
   * @returns {Array<Object>} Array of results
   */
  processMultiple(urls, options = {}) {
    if (!urls || urls.length === 0) {
      return [];
    }
    const delayMs = options.delayMs || 1000;
    const results = [];

    urls.forEach((url, index) => {
      try {
        console.log(
          "[ArticleSummarizer] Processing (" +
            (index + 1) +
            "/" +
            urls.length +
            "): " +
            url
        );

        const result = this.summarize(url);

        results.push({ success: true, data: result });

        if (index < urls.length - 1) {
          Utilities.sleep(delayMs);
        }
      } catch (e) {
        console.error(
          "[ArticleSummarizer] Error processing " + url + ": " + e.message
        );
        results.push({ success: false, url: url, error: e.message });
      }
    });

    return results;
  }

  /**
   * Extracts main content from HTML.
   * @private
   */
  _extractMainContent(html) {
    if (!html) return "";
    // Remove script and style tags
    let content = html.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "");
    content = content.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "");

    // Try to find article or main content
    const articleMatch = content.match(/<article[^>]*>([\s\S]*?)<\/article>/i);
    const mainMatch = content.match(/<main[^>]*>([\s\S]*?)<\/main>/i);

    let mainContent = articleMatch
      ? articleMatch[1]
      : mainMatch
      ? mainMatch[1]
      : content;

    // Remove HTML tags
    mainContent = mainContent.replace(/<[^>]+>/g, " ");

    // Clean up whitespace
    mainContent = mainContent.replace(/\s+/g, " ").trim();

    // Decode HTML entities
    mainContent = mainContent
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"');

    return mainContent.substring(0, 15000);
  }
}

// ===========================================
// Library Public Functions
// ===========================================

/**
 * Creates a new ArticleSummarizer instance.
 * Use this when calling from another GAS project.
 * @param {Object} options - Configuration options
 * @returns {ArticleSummarizer}
 */
function createSummarizer(options) {
  return new ArticleSummarizer(options);
}

/**
 * Quick summarize function for single URL.
 * @param {string} url - Article URL
 * @param {Object} options - Configuration options
 * @returns {Object} Summary result
 */
function summarizeUrl(url, options) {
  const summarizer = new ArticleSummarizer(options);
  return summarizer.summarize(url);
}
