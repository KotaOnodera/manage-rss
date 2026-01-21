// ===========================================
// テスト用関数（Test.js として新規ファイル作成）
// ===========================================

/**
 * OpenAIClient 単体テスト
 */
function testOpenAIClient() {
  const client = new OpenAIClient();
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
 */
function testArticleSummarizer() {
  const summarizer = new ArticleSummarizer();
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
 */
function runAllTests() {
  console.log("========================================");
  console.log("Starting All Tests...");
  console.log("========================================\n");

  testMainHelpers();
  console.log("\n");

  testRSSFetcherClean();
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
 */
function testMainHelpers() {
  console.log("=== main.js Helper Tests ===");

  try {
    const urls = parseWebhookUrls("https://a.com, https://b.com, ,invalid");
    console.log("Parsed URLs:", JSON.stringify(urls));

    const d1 = normalizeDate("invalid-date");
    const d2 = normalizeDate("2024-01-01T00:00:00Z");
    console.log("normalizeDate invalid:", d1.toISOString());
    console.log("normalizeDate valid:", d2.toISOString());

    const shouldSkip = shouldSkipHourly(new Date("2024-01-01T02:00:00+09:00"));
    console.log("shouldSkipHourly:", shouldSkip);

    console.log("✅ main.js helpers: SUCCESS");
  } catch (e) {
    console.error("❌ main.js helpers: FAILED -", e.message);
  }
}

/**
 * RSSFetcher ユーティリティテスト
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
 * ArticleSummarizer ガードテスト
 */
function testArticleSummarizerGuards() {
  console.log("=== ArticleSummarizer Guard Tests ===");
  try {
    const summarizer = new ArticleSummarizer();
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
