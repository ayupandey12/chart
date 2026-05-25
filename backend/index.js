import "dotenv/config";
import express from "express";
import cors from "cors";
import { createServer } from "http";
import { Server as SocketIO } from "socket.io";
import { fetchIntraday, fetchHistorical, fetchQuote, resolveYahooSymbol } from "./yahooRest.js";
import { processHistoricalData, getFiveYearDateRange } from "./candleAggregation.js";

const app = express();
const corsOrigin = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(",").map((origin) => origin.trim()).filter(Boolean)
  : "*";

app.use(express.json());
app.use(
  cors({
    origin: corsOrigin
  })
);

const httpServer = createServer(app);
const io = new SocketIO(httpServer, {
  cors: { origin: corsOrigin }
});

const PORT = process.env.PORT || 5000;

io.on("connection", (socket) => {
  socket.on("subscribe", ({ symbol, intervalMin }) => {
    const room = `${symbol}|${intervalMin}`;
    socket.join(room);
    console.log(`client ${socket.id} subscribed to ${room}`);
  });

  socket.on("disconnect", () => {
    console.log(`client ${socket.id} disconnected`);
  });
});

app.get("/", (req, res) => {
  const symbol = resolveYahooSymbol({
    symbol: req.query.symbol || process.env.YAHOO_SYMBOL || "^NSEI"
  });

  res.json({
    message: "Yahoo Finance Trading Chart Backend",
    status: "Running",
    provider: "Yahoo Finance",
    symbol,
    timestamp: new Date().toISOString(),
    nodeVersion: process.version,
    endpoints: {
      intraday: "/api/intraday",
      historical: "/api/historical",
      quote: "/api/quote",
      testYahoo: "/api/test-yahoo"
    }
  });
});

app.get("/api/test-yahoo", async (req, res) => {
  try {
    const symbol = resolveYahooSymbol({
      symbol: req.query.symbol || process.env.YAHOO_SYMBOL || "^NSEI"
    });

    const [historicalData, intradayData, quote] = await Promise.all([
      fetchHistorical({
        body: {
          symbol,
          timeframe: "1D",
          fromDate: "2025-01-10",
          toDate: "2025-01-14"
        }
      }),
      fetchIntraday({
        body: {
          symbol,
          interval: "5",
          fromDate: new Date(Date.now() - 5 * 86400 * 1000).toISOString().split("T")[0],
          toDate: new Date().toISOString().split("T")[0]
        }
      }),
      fetchQuote({ body: { symbol } })
    ]);

    res.json({
      status: "Yahoo Finance connection successful",
      symbol,
      quote,
      historicalPoints: historicalData.timestamp?.length || 0,
      intradayPoints: intradayData.timestamp?.length || 0,
      sampleData: {
        historicalRange: historicalData.timestamp?.length > 0
          ? {
              from: new Date(historicalData.timestamp[0] * 1000).toISOString().split("T")[0],
              to: new Date(historicalData.timestamp[historicalData.timestamp.length - 1] * 1000)
                .toISOString()
                .split("T")[0]
            }
          : null,
        intradayRange: intradayData.timestamp?.length > 0
          ? {
              from: new Date(intradayData.timestamp[0] * 1000).toISOString(),
              to: new Date(intradayData.timestamp[intradayData.timestamp.length - 1] * 1000).toISOString()
            }
          : null
      }
    });
  } catch (error) {
    console.error("Yahoo Finance test failed:", error.details || error.message);
    res.status(error.status || 500).json({
      status: "Yahoo Finance connection failed",
      error: error.message,
      details: error.details || null
    });
  }
});

app.get("/api/quote", async (req, res) => {
  try {
    const quote = await fetchQuote({
      body: {
        symbol: req.query.symbol,
        securityId: req.query.securityId
      }
    });

    res.json(quote);
  } catch (error) {
    console.error("Yahoo quote error:", error.details || error.message);
    res.status(error.status || 500).json({
      error: "Yahoo quote API failed",
      message: error.message,
      details: error.details || null
    });
  }
});

app.post("/api/intraday", async (req, res) => {
  const symbol = resolveYahooSymbol(req.body);
  const { interval, fromDate, toDate } = req.body;
  console.log(`Yahoo intraday API: ${symbol}, ${interval}m, ${fromDate} to ${toDate}`);

  try {
    const data = await fetchIntraday({ body: req.body });
    console.log(`Intraday success: ${data.timestamp?.length || 0} candles`);
    res.json(data);
  } catch (error) {
    console.error("Intraday API error:", error.details || error.message);
    res.status(error.status || 500).json({
      error: "Yahoo intraday API failed",
      message: error.message,
      details: error.details || null
    });
  }
});

app.post("/api/historical", async (req, res) => {
  const symbol = resolveYahooSymbol(req.body);
  const { timeframe, fromDate, toDate } = req.body;
  console.log(`Yahoo historical API: ${symbol}, ${timeframe}, ${fromDate} to ${toDate}`);

  try {
    let actualFromDate = fromDate;
    let actualToDate = toDate;

    if (["1D", "1W", "1M"].includes(timeframe)) {
      const fiveYearRange = getFiveYearDateRange();
      actualFromDate = fiveYearRange.fromDate;
      actualToDate = fiveYearRange.toDate;
      console.log(`Using 5-year range for ${timeframe}: ${actualFromDate} to ${actualToDate}`);
    }

    const data = await fetchHistorical({
      body: {
        ...req.body,
        fromDate: actualFromDate,
        toDate: actualToDate
      }
    });

    console.log(`Historical raw data: ${data.timestamp?.length || 0} daily candles`);

    const dailyCandles = (data.timestamp || []).map((time, index) => ({
      time: Math.floor(Number(time)),
      open: Number(data.open[index]),
      high: Number(data.high[index]),
      low: Number(data.low[index]),
      close: Number(data.close[index]),
      volume: Number(data.volume?.[index] || 0)
    }));

    const processedCandles = processHistoricalData(dailyCandles, timeframe);
    console.log(`Processed to ${timeframe}: ${processedCandles.length} candles`);

    res.json({
      timestamp: processedCandles.map((candle) => candle.time),
      open: processedCandles.map((candle) => candle.open),
      high: processedCandles.map((candle) => candle.high),
      low: processedCandles.map((candle) => candle.low),
      close: processedCandles.map((candle) => candle.close),
      volume: processedCandles.map((candle) => candle.volume),
      meta: {
        ...data.meta,
        requestedInterval: timeframe,
        returnedInterval: timeframe
      }
    });
  } catch (error) {
    console.error("Historical API error:", error.details || error.message);
    res.status(error.status || 500).json({
      error: "Yahoo historical API failed",
      message: error.message,
      details: error.details || null
    });
  }
});

httpServer.listen(PORT, () => {
  console.log(`Backend on :${PORT}`);
  console.log(`Using Yahoo Finance symbol ${process.env.YAHOO_SYMBOL || "^NSEI"}`);
});
