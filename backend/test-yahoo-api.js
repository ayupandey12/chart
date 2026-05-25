import "dotenv/config";
import { fetchHistorical, fetchIntraday, fetchQuote, resolveYahooSymbol } from "./yahooRest.js";

const symbol = resolveYahooSymbol({ symbol: process.env.YAHOO_SYMBOL || "^NSEI" });

console.log("Testing Yahoo Finance integration\n");
console.log(`Symbol: ${symbol}`);
console.log(`Timeout: ${process.env.YAHOO_REQUEST_TIMEOUT_MS || 15000}ms\n`);

async function testHistoricalAPI() {
  console.log("Testing historical API...");

  try {
    const response = await fetchHistorical({
      body: {
        symbol,
        timeframe: "1D",
        fromDate: "2025-01-10",
        toDate: "2025-01-14"
      }
    });

    console.log("Historical API success");
    console.log(`Data points received: ${response.timestamp?.length || 0}`);

    if (response.timestamp?.length > 0) {
      console.log(
        `Date range: ${new Date(response.timestamp[0] * 1000).toISOString().split("T")[0]} to ` +
        `${new Date(response.timestamp[response.timestamp.length - 1] * 1000).toISOString().split("T")[0]}`
      );
      console.log(`Price range: ${Math.min(...response.low).toFixed(2)} - ${Math.max(...response.high).toFixed(2)}`);
    }

    return true;
  } catch (error) {
    console.error("Historical API failed:", error.details || error.message);
    return false;
  }
}

async function testIntradayAPI() {
  console.log("\nTesting intraday API...");

  try {
    const today = new Date();
    const fiveDaysAgo = new Date(today.getTime() - 5 * 86400 * 1000);

    const response = await fetchIntraday({
      body: {
        symbol,
        interval: "5",
        fromDate: fiveDaysAgo.toISOString().split("T")[0],
        toDate: today.toISOString().split("T")[0]
      }
    });

    console.log("Intraday API success");
    console.log(`Data points received: ${response.timestamp?.length || 0}`);

    if (response.timestamp?.length > 0) {
      console.log(
        `Time range: ${new Date(response.timestamp[0] * 1000).toLocaleString()} to ` +
        `${new Date(response.timestamp[response.timestamp.length - 1] * 1000).toLocaleString()}`
      );
      console.log(`Price range: ${Math.min(...response.low).toFixed(2)} - ${Math.max(...response.high).toFixed(2)}`);
    }

    return true;
  } catch (error) {
    console.error("Intraday API failed:", error.details || error.message);
    return false;
  }
}

async function testQuoteAPI() {
  console.log("\nTesting quote API...");

  try {
    const quote = await fetchQuote({ body: { symbol } });

    console.log("Quote API success");
    console.log(`Last price: ${quote.regularMarketPrice}`);
    console.log(`Previous close: ${quote.previousClose}`);
    console.log(`Market time: ${quote.regularMarketTime ? new Date(quote.regularMarketTime * 1000).toLocaleString() : "n/a"}`);

    return true;
  } catch (error) {
    console.error("Quote API failed:", error.details || error.message);
    return false;
  }
}

async function runTests() {
  const historicalSuccess = await testHistoricalAPI();
  const intradaySuccess = await testIntradayAPI();
  const quoteSuccess = await testQuoteAPI();

  console.log("\nTest Results:");
  console.log(`Historical API: ${historicalSuccess ? "PASS" : "FAIL"}`);
  console.log(`Intraday API: ${intradaySuccess ? "PASS" : "FAIL"}`);
  console.log(`Quote API: ${quoteSuccess ? "PASS" : "FAIL"}`);

  if (!historicalSuccess || !intradaySuccess || !quoteSuccess) {
    process.exitCode = 1;
  }
}

runTests().catch((error) => {
  console.error(error);
  process.exit(1);
});
