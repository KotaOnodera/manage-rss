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

  testOpenAIClient();
  console.log("\n");

  testArticleSummarizer();

  console.log("\n========================================");
  console.log("All Tests Completed!");
  console.log("========================================");
}
