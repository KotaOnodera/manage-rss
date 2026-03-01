// ===========================================
// テスト用関数（Test.js として新規ファイル作成）
// ===========================================

/**
 * OpenAIClient 単体テスト
 * @returns {void}
 * @example
 * testOpenAIClient();
 */
function testOpenAIClient() {
  const apiKey = PropertiesService.getScriptProperties().getProperty("OPENAI_API_KEY");
  if (!apiKey) {
    console.warn("Skipping OpenAIClient test: OPENAI_API_KEY is not set.");
    return;
  }

  const client = new OpenAIClient({ apiKey: apiKey });
  const testContent =
    "これはテスト用のコンテンツです。SREの業務についての記事で、収益改善とビジネス貢献について述べています。";

  try {
    const result = client.summarizeArticle(
      "https://example.com/test",
      testContent
    );
    console.log("=== OpenAIClient Test ===");
    console.log("Title:", result.title);
    console.log("Summary:", JSON.stringify(result.summary, null, 2));
    console.log("Tags:", result.tags);
    console.log("✅ OpenAIClient: SUCCESS");
  } catch (e) {
    console.error("❌ OpenAIClient: FAILED -", e.message);
  }
}

/**
 * ArticleSummarizer 統合テスト（実際のURL）
 * @returns {void}
 * @example
 * testArticleSummarizer();
 */
function testArticleSummarizer() {
  const apiKey = PropertiesService.getScriptProperties().getProperty("OPENAI_API_KEY");
  if (!apiKey) {
    console.warn("Skipping ArticleSummarizer test: OPENAI_API_KEY is not set.");
    return;
  }

  const summarizer = new ArticleSummarizer({ openaiApiKey: apiKey });
  const testUrl = "https://zenn.dev/mixi/articles/sre-work-along-with-business";

  console.log("=== ArticleSummarizer Test ===");
  console.log("Testing URL:", testUrl);

  try {
    // 1. コンテンツ取得テスト
    const content = summarizer.fetchContent(testUrl);
    console.log("Content length:", content ? content.length : 0);

    // 2. 要約のみテスト
    const result = summarizer.summarize(testUrl);
    console.log("Title:", result.title);
    console.log("Summary:", JSON.stringify(result.summary, null, 2));
    console.log("Tags:", result.tags);
    console.log("✅ ArticleSummarizer: SUCCESS");
  } catch (e) {
    console.error("❌ ArticleSummarizer: FAILED -", e.message);
  }
}

/**
 * 全テスト実行
 * @returns {void}
 * @example
 * runAllTests();
 */
function runAllTests() {
  console.log("========================================");
  console.log("Starting All Tests...");
  console.log("========================================\n");

  testMainHelpers();
  console.log("\n");

  testUtilsHelpers();
  console.log("\n");

  testRSSFetcherClean();
  console.log("\n");

  testRSSFetcherParseXml();
  console.log("\n");

  testOpenAIClient();
  console.log("\n");

  testArticleSummarizer();
  console.log("\n");

  testArticleSummarizerGuards();

  console.log("\n========================================");
  console.log("All Tests Completed!");
  console.log("========================================");
}

/**
 * main.js のヘルパー関数テスト
 * @returns {void}
 * @example
 * testMainHelpers();
 */
function testMainHelpers() {
  console.log("=== main.js Helper Tests ===");

  try {
    const shouldSkip = shouldSkipHourly(new Date("2024-01-01T02:00:00+09:00"));
    if (!shouldSkip) {
      throw new Error("shouldSkipHourly should return true for 2 AM");
    }

    const config = { SKIP_HOURLY_START: 22, SKIP_HOURLY_END: 2 };
    const skipLate = shouldSkipHourly(new Date("2024-01-01T23:00:00+09:00"), config);
    const skipEarly = shouldSkipHourly(new Date("2024-01-01T01:00:00+09:00"), config);
    const skipMid = shouldSkipHourly(new Date("2024-01-01T03:00:00+09:00"), config);
    if (!skipLate || !skipEarly || skipMid) {
      throw new Error("shouldSkipHourly wrap-around range failed");
    }

    console.log("✅ main.js helpers: SUCCESS");
  } catch (e) {
    console.error("❌ main.js helpers: FAILED -", e.message);
  }
}

/**
 * Utils ヘルパーのテスト
 * @returns {void}
 * @example
 * testUtilsHelpers();
 */
function testUtilsHelpers() {
  console.log("=== Utils Helper Tests ===");

  try {
    const urls = parseWebhookUrls("https://a.com, https://a.com, invalid, http://b.com");
    if (urls.length !== 2 || urls[0] !== "https://a.com" || urls[1] !== "http://b.com") {
      throw new Error("parseWebhookUrls failed");
    }

    const d1 = normalizeDate("invalid-date");
    if (d1.getTime() !== 0) {
      throw new Error("normalizeDate should return epoch on invalid date");
    }

    const parsedInt = parseInteger("3", 0);
    if (parsedInt !== 3) {
      throw new Error("parseInteger failed");
    }

    const cleaned = cleanAndTruncateText("<p>Hello<br>world &amp; all</p>", 10);
    if (!cleaned || cleaned.indexOf("Hello") !== 0) {
      throw new Error("cleanAndTruncateText failed");
    }

    const extracted = extractMainTextFromHtml("<article>Hi&nbsp;there</article>");
    if (extracted !== "Hi there") {
      throw new Error("extractMainTextFromHtml failed");
    }

    const row = buildLogRow(
      { title: "T", link: "L", date: new Date("2024-01-02T00:00:00Z") },
      "Site",
      new Date("2024-01-01T00:00:00Z")
    );
    if (row.length !== 5 || row[0] !== "T" || row[2] !== "Site") {
      throw new Error("buildLogRow failed");
    }

    const dedupeResult = dedupeItemsByUrl(
      [{ link: "https://a" }, { link: "https://a" }, { link: "https://b" }],
      {}
    );
    if (dedupeResult.items.length !== 2 || dedupeResult.duplicateCount !== 1) {
      throw new Error("dedupeItemsByUrl failed");
    }

    const maxDate = getMaxItemDate([
      { date: new Date("2024-01-01T00:00:00Z") },
      { date: new Date("2024-01-03T00:00:00Z") }
    ]);
    if (!maxDate || maxDate.toISOString().indexOf("2024-01-03") === -1) {
      throw new Error("getMaxItemDate failed");
    }

    console.log("✅ Utils helpers: SUCCESS");
  } catch (e) {
    console.error("❌ Utils helpers: FAILED -", e.message);
  }
}

/**
 * RSSFetcher ユーティリティテスト
 * @returns {void}
 * @example
 * testRSSFetcherClean();
 */
function testRSSFetcherClean() {
  console.log("=== RSSFetcher cleanAndTruncateText Test ===");
  try {
    const fetcher = new RSSFetcher();
    const text = fetcher.cleanAndTruncateText(
      "<p>Hello<br>world &amp; everyone</p>",
      10
    );
    console.log("Cleaned:", text);
    console.log("✅ RSSFetcher: SUCCESS");
  } catch (e) {
    console.error("❌ RSSFetcher: FAILED -", e.message);
  }
}

/**
 * RSSFetcher XML パーステスト
 * @returns {void}
 * @example
 * testRSSFetcherParseXml();
 */
function testRSSFetcherParseXml() {
  console.log("=== RSSFetcher parseItemsFromXml Test ===");
  try {
    const fetcher = new RSSFetcher();
    const rssXml = "<?xml version=\"1.0\" encoding=\"UTF-8\"?>" +
      "<rss version=\"2.0\"><channel>" +
      "<item><title>RSS Item</title><link>https://example.com/rss</link>" +
      "<pubDate>Mon, 01 Jan 2024 00:00:00 GMT</pubDate>" +
      "<description>Hello RSS</description></item>" +
      "</channel></rss>";

    const rssItems = fetcher.parseItemsFromXml(rssXml, new Date("2023-12-31T00:00:00Z"));
    if (rssItems.length !== 1 || rssItems[0].title !== "RSS Item") {
      throw new Error("RSS parse failed");
    }

    const atomXml = "<?xml version=\"1.0\" encoding=\"utf-8\"?>" +
      "<feed xmlns=\"http://www.w3.org/2005/Atom\">" +
      "<entry><title>Atom Item</title>" +
      "<link href=\"https://example.com/atom\"/>" +
      "<updated>2024-01-01T00:00:00Z</updated>" +
      "<summary>Hello Atom</summary></entry>" +
      "</feed>";

    const atomItems = fetcher.parseItemsFromXml(atomXml, new Date("2023-12-31T00:00:00Z"));
    if (atomItems.length !== 1 || atomItems[0].link !== "https://example.com/atom") {
      throw new Error("Atom parse failed");
    }

    console.log("✅ RSSFetcher parseItemsFromXml: SUCCESS");
  } catch (e) {
    console.error("❌ RSSFetcher parseItemsFromXml: FAILED -", e.message);
  }
}

/**
 * ArticleSummarizer ガードテスト
 * @returns {void}
 * @example
 * testArticleSummarizerGuards();
 */
function testArticleSummarizerGuards() {
  console.log("=== ArticleSummarizer Guard Tests ===");
  try {
    const summarizer = new ArticleSummarizer({ openaiApiKey: "DUMMY" });
    try {
      summarizer.summarize("");
      console.error("❌ summarize empty URL should fail");
    } catch (e) {
      console.log("summarize empty URL:", e.message);
    }

    const results = summarizer.processMultiple([]);
    console.log("processMultiple empty:", JSON.stringify(results));
    console.log("✅ ArticleSummarizer guards: SUCCESS");
  } catch (e) {
    console.error("❌ ArticleSummarizer guards: FAILED -", e.message);
  }
}
