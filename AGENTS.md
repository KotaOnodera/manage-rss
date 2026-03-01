# Repository Guidelines

## Project Structure & Module Organization
The repository is a Google Apps Script (GAS) project. Core entrypoints live in `main.js` (`runHourly`, `runDaily`) and orchestration happens through `Config.js`, `SpreadsheetHandler.js`, `RSSFetcher.js`, and `ChatNotifier.js`. Optional summarization and Notion integration are in `Library/` (`ArticleSummarizer.js`, `OpenAIClient.js`, `NotionClient.js`). Tests are GAS functions in `test/LibraryTest.js`. Diagrams and design assets live in `doc/`, and `appsscript.json` defines the GAS manifest.

## Build, Test, and Development Commands
There is no local build step; deploy by copying the `.js` files into the GAS editor or by using `clasp` after you add a local `.clasp.json`. Runtime entrypoints are `runHourly()` and `runDaily()` in `main.js`. For tests, open `test/LibraryTest.js` in GAS and run `runAllTests()`.

## Coding Style & Naming Conventions
Use 2-space indentation and ES5-compatible JavaScript for Apps Script. Function names are `camelCase` (e.g., `processRSSFlow`), class names are `PascalCase` (e.g., `RSSFetcher`), and constants are `UPPER_SNAKE_CASE` when added. Prefer small, single-purpose functions with explicit parameters; use `console.log`, `console.warn`, and `console.error` for runtime diagnostics. Keep configuration in `Config.js` and avoid hardcoding API keys or webhook URLs.

## Testing Guidelines
Tests are plain GAS functions prefixed with `test` (e.g., `testOpenAIClient`) and are aggregated in `runAllTests()`. Tests that call OpenAI or Notion require the corresponding script properties to be set before execution. Keep tests deterministic where possible and avoid writing to production sheets during testing.

## Commit & Pull Request Guidelines
Recent commits use short, imperative messages with optional prefixes like `feat:` or ticket IDs like `KLT-527:`. Follow that pattern when adding commits. PRs should include a concise summary, how to test (e.g., “Run `runAllTests()` in GAS”), and note any required sheet schema changes or new script properties.

## Configuration & Security
Configure `SPREADSHEET_ID`, `SHEET_NAME_RSS_MASTER`, and `SHEET_NAME_TECH_BLOG` in GAS script properties, plus `OPENAI_API_KEY`/`NOTION_API_KEY` when using the summarizer. Never commit secrets to the repository. Webhook URLs are stored in the `RSS_Master` sheet (comma-separated values in column G) and should be validated before deployment.
