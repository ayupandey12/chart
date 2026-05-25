import axios from "axios";

const DEFAULT_YAHOO_SYMBOL = process.env.YAHOO_SYMBOL || "^NSEI";
const REQUEST_TIMEOUT_MS = Number(process.env.YAHOO_REQUEST_TIMEOUT_MS || 15000);
const REQUEST_RETRIES = Number(process.env.YAHOO_REQUEST_RETRIES || 2);
const YAHOO_CHART_HOSTS = (process.env.YAHOO_CHART_HOSTS || "query1.finance.yahoo.com,query2.finance.yahoo.com")
  .split(",")
  .map((host) => host.trim())
  .filter(Boolean);
const responseCache = new Map();

const SECURITY_ID_TO_YAHOO_SYMBOL = {
  "13": "^NSEI",
  NIFTY: "^NSEI",
  NIFTY50: "^NSEI",
  "^NSEI": "^NSEI"
};

const INTRADAY_INTERVALS = {
  "1": { yahooInterval: "1m", maxLookbackDays: 30, maxChunkDays: 7 },
  "1m": { yahooInterval: "1m", maxLookbackDays: 30, maxChunkDays: 7 },
  "2": { yahooInterval: "2m", maxLookbackDays: 30, maxChunkDays: 60 },
  "2m": { yahooInterval: "2m", maxLookbackDays: 30, maxChunkDays: 60 },
  "5": { yahooInterval: "5m", maxLookbackDays: 30, maxChunkDays: 60 },
  "5m": { yahooInterval: "5m", maxLookbackDays: 30, maxChunkDays: 60 },
  "15": { yahooInterval: "15m", maxLookbackDays: 30, maxChunkDays: 60 },
  "15m": { yahooInterval: "15m", maxLookbackDays: 30, maxChunkDays: 60 },
  "25": { yahooInterval: "5m", aggregateMinutes: 25, maxLookbackDays: 30, maxChunkDays: 60 },
  "25m": { yahooInterval: "5m", aggregateMinutes: 25, maxLookbackDays: 30, maxChunkDays: 60 },
  "30": { yahooInterval: "30m", maxLookbackDays: 60, maxChunkDays: 60 },
  "30m": { yahooInterval: "30m", maxLookbackDays: 60, maxChunkDays: 60 },
  "60": { yahooInterval: "60m", maxLookbackDays: 730, maxChunkDays: 730 },
  "60m": { yahooInterval: "60m", maxLookbackDays: 730, maxChunkDays: 730 },
  "1h": { yahooInterval: "60m", maxLookbackDays: 730, maxChunkDays: 730 }
};

function emptyResponse(meta = {}) {
  return {
    timestamp: [],
    open: [],
    high: [],
    low: [],
    close: [],
    volume: [],
    meta
  };
}

function toFiniteNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function parseDateStart(dateString) {
  if (!dateString) return null;
  const value = Date.parse(`${dateString}T00:00:00Z`);
  return Number.isNaN(value) ? null : Math.floor(value / 1000);
}

function parseDateEnd(dateString) {
  if (!dateString) return null;
  const value = Date.parse(`${dateString}T00:00:00Z`);
  return Number.isNaN(value) ? null : Math.floor(value / 1000) + 86400;
}

function normalizePeriod({ fromDate, toDate, maxLookbackDays }) {
  const nowSec = Math.floor(Date.now() / 1000);
  const latestAllowedToSec = nowSec + 60;
  const earliestAllowedFromSec = maxLookbackDays
    ? nowSec - maxLookbackDays * 86400
    : null;

  let fromSec = parseDateStart(fromDate);
  let toSec = parseDateEnd(toDate);

  if (!toSec || toSec > latestAllowedToSec) {
    toSec = latestAllowedToSec;
  }

  if (!fromSec) {
    fromSec = earliestAllowedFromSec || nowSec - 365 * 86400;
  }

  if (earliestAllowedFromSec && toSec <= earliestAllowedFromSec) {
    return {
      fromSec: earliestAllowedFromSec,
      toSec,
      empty: true,
      rangeLimited: true
    };
  }

  const unclampedFromSec = fromSec;
  if (earliestAllowedFromSec && fromSec < earliestAllowedFromSec) {
    fromSec = earliestAllowedFromSec;
  }

  return {
    fromSec,
    toSec,
    empty: fromSec >= toSec,
    rangeLimited: fromSec !== unclampedFromSec
  };
}

function resolveYahooSymbol(body = {}) {
  const requested =
    body.yahooSymbol ||
    body.symbol ||
    body.securityId ||
    body.tradingSymbol ||
    DEFAULT_YAHOO_SYMBOL;

  return SECURITY_ID_TO_YAHOO_SYMBOL[String(requested).toUpperCase()] || String(requested);
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableNetworkError(error) {
  return ["ENOTFOUND", "EAI_AGAIN", "ECONNRESET", "ETIMEDOUT", "ECONNABORTED"].includes(error?.code);
}

async function fetchYahooChartFromHost({ host, symbol, interval, fromSec, toSec }) {
  const url = `https://${host}/v8/finance/chart/${encodeURIComponent(symbol)}`;

  const response = await axios.get(url, {
    params: {
      period1: fromSec,
      period2: toSec,
      interval,
      includePrePost: false,
      events: "div,splits"
    },
    headers: {
      Accept: "application/json",
      "User-Agent": "Mozilla/5.0"
    },
    timeout: REQUEST_TIMEOUT_MS,
    validateStatus: (status) => status < 500
  });

  const chart = response.data?.chart;
  if (chart?.error) {
    const error = new Error(chart.error.description || chart.error.code || "Yahoo Finance chart error");
    error.status = response.status;
    error.details = chart.error;
    throw error;
  }

  const result = chart?.result?.[0];
  if (!result) {
    return { candles: [], meta: { symbol, yahooHost: host } };
  }

  const normalized = normalizeYahooResult(result, symbol);
  return {
    ...normalized,
    meta: {
      ...normalized.meta,
      yahooHost: host
    }
  };
}

async function fetchYahooChart({ symbol, interval, fromSec, toSec }) {
  let lastError = null;

  for (let attempt = 0; attempt <= REQUEST_RETRIES; attempt += 1) {
    for (const host of YAHOO_CHART_HOSTS) {
      try {
        return await fetchYahooChartFromHost({ host, symbol, interval, fromSec, toSec });
      } catch (error) {
        lastError = error;
        const retryable = isRetryableNetworkError(error) || error.status === 429 || error.status >= 500;
        console.warn(
          `Yahoo chart request failed (${host}, attempt ${attempt + 1}/${REQUEST_RETRIES + 1}):`,
          error.details || error.message
        );

        if (!retryable) {
          throw error;
        }
      }
    }

    if (attempt < REQUEST_RETRIES) {
      await wait(300 * (attempt + 1));
    }
  }

  throw lastError || new Error("Yahoo Finance chart request failed");
}

function normalizeYahooResult(result, fallbackSymbol) {
  const quote = result.indicators?.quote?.[0] || {};
  const timestamps = result.timestamp || [];
  const candles = [];

  for (let i = 0; i < timestamps.length; i += 1) {
    const close = toFiniteNumber(quote.close?.[i]);
    if (close === null) continue;

    const open = toFiniteNumber(quote.open?.[i]) ?? close;
    const high = toFiniteNumber(quote.high?.[i]) ?? Math.max(open, close);
    const low = toFiniteNumber(quote.low?.[i]) ?? Math.min(open, close);
    const volume = toFiniteNumber(quote.volume?.[i]) ?? 0;

    candles.push({
      time: Math.floor(Number(timestamps[i])),
      open,
      high,
      low,
      close,
      volume
    });
  }

  return {
    candles,
    meta: normalizeMeta(result.meta || {}, fallbackSymbol, candles)
  };
}

function normalizeMeta(meta, fallbackSymbol, candles) {
  const lastCandle = candles[candles.length - 1];
  const regularMarketPrice = toFiniteNumber(meta.regularMarketPrice) ?? lastCandle?.close ?? null;
  const previousClose =
    toFiniteNumber(meta.chartPreviousClose) ??
    toFiniteNumber(meta.previousClose) ??
    null;

  return {
    provider: "Yahoo Finance",
    symbol: meta.symbol || fallbackSymbol,
    shortName: meta.shortName || meta.longName || meta.symbol || fallbackSymbol,
    currency: meta.currency || null,
    exchangeName: meta.exchangeName || null,
    dataGranularity: meta.dataGranularity || null,
    gmtoffset: toFiniteNumber(meta.gmtoffset),
    regularMarketPrice,
    previousClose,
    regularMarketTime: toFiniteNumber(meta.regularMarketTime)
  };
}

function dedupeAndSortCandles(candles) {
  const byTime = new Map();
  for (const candle of candles) {
    byTime.set(candle.time, candle);
  }

  return [...byTime.values()].sort((a, b) => a.time - b.time);
}

function aggregateCandlesByMinutes(candles, intervalMinutes) {
  if (!intervalMinutes || !candles.length) return candles;

  const aggregated = [];
  let current = null;
  const bucketSeconds = intervalMinutes * 60;

  for (const candle of candles) {
    const bucketTime = Math.floor(candle.time / bucketSeconds) * bucketSeconds;

    if (!current || current.time !== bucketTime) {
      if (current) aggregated.push(current);
      current = {
        time: bucketTime,
        open: candle.open,
        high: candle.high,
        low: candle.low,
        close: candle.close,
        volume: candle.volume || 0
      };
      continue;
    }

    current.high = Math.max(current.high, candle.high);
    current.low = Math.min(current.low, candle.low);
    current.close = candle.close;
    current.volume += candle.volume || 0;
  }

  if (current) aggregated.push(current);
  return aggregated;
}

function candlesToResponse(candles, meta = {}) {
  const sortedCandles = dedupeAndSortCandles(candles);

  return {
    timestamp: sortedCandles.map((candle) => candle.time),
    open: sortedCandles.map((candle) => candle.open),
    high: sortedCandles.map((candle) => candle.high),
    low: sortedCandles.map((candle) => candle.low),
    close: sortedCandles.map((candle) => candle.close),
    volume: sortedCandles.map((candle) => candle.volume || 0),
    meta
  };
}

function getCacheKey({ symbol, interval, fromSec, toSec, extra = "" }) {
  return `${symbol}|${interval}|${fromSec}|${toSec}|${extra}`;
}

function setCachedResponse(key, response) {
  responseCache.set(key, {
    savedAt: Date.now(),
    response
  });
}

function getCachedResponse(key) {
  const cached = responseCache.get(key);
  if (!cached) return null;

  return {
    ...cached.response,
    meta: {
      ...cached.response.meta,
      servedFromCache: true,
      cachedAt: new Date(cached.savedAt).toISOString()
    }
  };
}

async function fetchYahooChartChunked({ symbol, interval, fromSec, toSec, maxChunkDays }) {
  const maxChunkSeconds = maxChunkDays * 86400;
  const chunks = [];
  let cursor = fromSec;

  while (cursor < toSec) {
    const chunkToSec = Math.min(cursor + maxChunkSeconds, toSec);
    chunks.push({ fromSec: cursor, toSec: chunkToSec });
    cursor = chunkToSec + 1;
  }

  const candles = [];
  let latestMeta = { provider: "Yahoo Finance", symbol };
  const failedChunks = [];

  for (const chunk of chunks) {
    try {
      const result = await fetchYahooChart({
        symbol,
        interval,
        fromSec: chunk.fromSec,
        toSec: chunk.toSec
      });

      candles.push(...result.candles);
      latestMeta = { ...latestMeta, ...result.meta };
    } catch (error) {
      failedChunks.push({
        from: new Date(chunk.fromSec * 1000).toISOString(),
        to: new Date(chunk.toSec * 1000).toISOString(),
        message: error.message
      });

      console.warn(
        `Skipping failed Yahoo chunk for ${symbol} ${interval}: ` +
        `${new Date(chunk.fromSec * 1000).toISOString()} to ${new Date(chunk.toSec * 1000).toISOString()}`
      );
    }
  }

  if (candles.length === 0 && failedChunks.length > 0) {
    const error = new Error(`Yahoo Finance failed for all ${failedChunks.length} requested chunk(s)`);
    error.details = failedChunks;
    throw error;
  }

  return {
    candles: dedupeAndSortCandles(candles),
    meta: {
      ...latestMeta,
      failedChunks
    }
  };
}

export async function fetchIntraday({ body }) {
  const symbol = resolveYahooSymbol(body);
  const requestedInterval = String(body.interval || "5");
  const config = INTRADAY_INTERVALS[requestedInterval] || INTRADAY_INTERVALS["5"];
  const period = normalizePeriod({
    fromDate: body.fromDate,
    toDate: body.toDate,
    maxLookbackDays: config.maxLookbackDays
  });

  const baseMeta = {
    provider: "Yahoo Finance",
    symbol,
    requestedInterval,
    yahooInterval: config.yahooInterval,
    maxLookbackDays: config.maxLookbackDays,
    rangeLimited: period.rangeLimited
  };

  if (period.empty) {
    return emptyResponse(baseMeta);
  }

  const cacheKey = getCacheKey({
    symbol,
    interval: requestedInterval,
    fromSec: period.fromSec,
    toSec: period.toSec,
    extra: config.aggregateMinutes || ""
  });

  console.log(
    `Fetching Yahoo intraday ${symbol}: ${requestedInterval}m via ${config.yahooInterval}, ` +
    `${new Date(period.fromSec * 1000).toISOString()} to ${new Date(period.toSec * 1000).toISOString()}`
  );

  let result;
  try {
    result = await fetchYahooChartChunked({
      symbol,
      interval: config.yahooInterval,
      fromSec: period.fromSec,
      toSec: period.toSec,
      maxChunkDays: config.maxChunkDays
    });
  } catch (error) {
    const cached = getCachedResponse(cacheKey);
    if (cached) {
      console.warn(`Serving cached Yahoo intraday response for ${symbol} ${requestedInterval}m`);
      return cached;
    }

    throw error;
  }

  const candles = config.aggregateMinutes
    ? aggregateCandlesByMinutes(result.candles, config.aggregateMinutes)
    : result.candles;

  const response = candlesToResponse(candles, {
    ...baseMeta,
    ...result.meta,
    returnedInterval: config.aggregateMinutes ? `${config.aggregateMinutes}m` : config.yahooInterval
  });

  setCachedResponse(cacheKey, response);
  return response;
}

export async function fetchHistorical({ body }) {
  const symbol = resolveYahooSymbol(body);
  const fromSec = parseDateStart(body.fromDate) || Math.floor((Date.now() - 5 * 365 * 86400 * 1000) / 1000);
  const toSec = Math.min(parseDateEnd(body.toDate) || Math.floor(Date.now() / 1000) + 60, Math.floor(Date.now() / 1000) + 60);

  if (fromSec >= toSec) {
    return emptyResponse({
      provider: "Yahoo Finance",
      symbol,
      requestedInterval: body.timeframe || "1D"
    });
  }

  console.log(
    `Fetching Yahoo historical ${symbol}: 1d, ` +
    `${new Date(fromSec * 1000).toISOString()} to ${new Date(toSec * 1000).toISOString()}`
  );

  const cacheKey = getCacheKey({ symbol, interval: "1d", fromSec, toSec, extra: body.timeframe || "1D" });
  let result;
  try {
    result = await fetchYahooChart({
      symbol,
      interval: "1d",
      fromSec,
      toSec
    });
  } catch (error) {
    const cached = getCachedResponse(cacheKey);
    if (cached) {
      console.warn(`Serving cached Yahoo historical response for ${symbol}`);
      return cached;
    }

    throw error;
  }

  const response = candlesToResponse(result.candles, {
    ...result.meta,
    requestedInterval: body.timeframe || "1D",
    returnedInterval: "1d"
  });

  setCachedResponse(cacheKey, response);
  return response;
}

export async function fetchQuote({ body = {} } = {}) {
  const symbol = resolveYahooSymbol(body);
  const nowSec = Math.floor(Date.now() / 1000);
  const result = await fetchYahooChart({
    symbol,
    interval: "1m",
    fromSec: nowSec - 86400,
    toSec: nowSec + 60
  });

  return result.meta;
}

export { resolveYahooSymbol };
