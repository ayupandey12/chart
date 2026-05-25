import React, { useState, useEffect, useCallback, useRef } from "react";
import Chart from "./Chart.jsx";
import DrawingToolsButton from "./DrawingToolsButton.jsx";
import IndicatorsDropdown from "./IndicatorsDropdown.jsx";
import axios from "axios";

const BACKEND = import.meta.env.VITE_BACKEND_URL || "http://localhost:5000";

// Map UI -> minutes (for intraday). For D (daily) we’ll use historical API.
// Utility function to format date as YYYY-MM-DD
function formatDate(date: Date): string {
  return date.toISOString().split("T")[0];
}

// Timeframe options (Yahoo Finance limits + 5-year historical data)
const timeframes = [
  { label: "1m", value: "1m", interval: "1", days: 30, endpoint: "intraday" },
  { label: "5m", value: "5m", interval: "5", days: 60, endpoint: "intraday" },
  { label: "15m", value: "15m", interval: "15", days: 60, endpoint: "intraday" },
  { label: "25m", value: "25m", interval: "25", days: 60, endpoint: "intraday" },
  { label: "60m", value: "60m", interval: "60", days: 90, endpoint: "intraday" },
  { label: "1D", value: "1D", interval: "1D", days: 1825, endpoint: "historical" }, // 5 years
  { label: "1W", value: "1W", interval: "1W", days: 1825, endpoint: "historical" }, // 5 years
  { label: "1M", value: "1M", interval: "1M", days: 1825, endpoint: "historical" }  // 5 years
];

// Single timeframe configuration
function getTimeframeConfig(timeframe: string) {
  const config = timeframes.find(tf => tf.value === timeframe);
  if (!config) {
    // Default to 5m if timeframe not found
    return timeframes.find(tf => tf.value === "5m")!;
  }
  return config;
}

function getChartConfig(timeframe: string) {
  const config = getTimeframeConfig(timeframe);
  const today = new Date();
  let fromDate = new Date(today);

  // For intraday: use each Yahoo interval's available lookback.
  // For historical: use 5 years for 1D, 1W, 1M
  if (config.endpoint === "intraday") {
    fromDate.setDate(today.getDate() - config.days);
  } else {
    // Historical data: 5 years back
    fromDate.setFullYear(today.getFullYear() - 5);
  }

  return {
    interval: config.interval,
    fromDate: formatDate(fromDate),
    toDate: formatDate(today),
    endpoint: config.endpoint
  };
}

// Helper function to aggregate 1-minute candles into higher timeframes
function aggregateCandles(minuteCandles: any[], targetTimeframe: string) {
  if (!minuteCandles.length) return [];

  const result = [];
  let currentPeriod = null;
  let currentCandle = null;

  for (const candle of minuteCandles) {
    const candleTime = new Date(candle.time * 1000);
    let periodKey;

    // Determine period based on timeframe
    if (targetTimeframe === "1D") {
      periodKey = candleTime.toDateString(); // Group by day
    } else if (targetTimeframe === "1W") {
      const weekStart = new Date(candleTime);
      weekStart.setDate(candleTime.getDate() - candleTime.getDay()); // Start of week
      periodKey = weekStart.toDateString();
    } else if (targetTimeframe === "1M") {
      periodKey = `${candleTime.getFullYear()}-${candleTime.getMonth()}`; // Group by month
    }

    if (currentPeriod !== periodKey) {
      // Start new period
      if (currentCandle) {
        result.push(currentCandle);
      }
      currentPeriod = periodKey;
      currentCandle = {
        time: Math.floor(candleTime.getTime() / 1000),
        open: Number(candle.open),
        high: Number(candle.high),
        low: Number(candle.low),
        close: Number(candle.close)
      };
    } else {
      // Update existing period
      currentCandle.high = Math.max(currentCandle.high, Number(candle.high));
      currentCandle.low = Math.min(currentCandle.low, Number(candle.low));
      currentCandle.close = Number(candle.close);
    }
  }

  // Add the last candle
  if (currentCandle) {
    result.push(currentCandle);
  }

  return result;
}

// Helper function to aggregate daily candles into weekly candles
function aggregateWeeklyCandles(dailyCandles: any[]) {
  if (!dailyCandles.length) return [];

  const weeks: any[] = [];
  let currentWeek: any[] = [];
  let currentWeekStart: Date | null = null;

  for (const candle of dailyCandles) {
    const candleDate = new Date(candle.time * 1000);
    const weekStart = new Date(candleDate);
    weekStart.setDate(candleDate.getDate() - candleDate.getDay()); // Start of week (Sunday)
    weekStart.setHours(0, 0, 0, 0);

    if (!currentWeekStart || weekStart.getTime() !== currentWeekStart.getTime()) {
      // New week started
      if (currentWeek.length > 0) {
        weeks.push({
          time: Math.floor(currentWeekStart!.getTime() / 1000),
          open: currentWeek[0].open,
          high: Math.max(...currentWeek.map(c => c.high)),
          low: Math.min(...currentWeek.map(c => c.low)),
          close: currentWeek[currentWeek.length - 1].close,
          volume: currentWeek.reduce((sum, c) => sum + (c.volume || 0), 0) // Sum volume for the week
        });
      }
      currentWeek = [candle];
      currentWeekStart = weekStart;
    } else {
      // Same week
      currentWeek.push(candle);
    }
  }

  // Add the last week
  if (currentWeek.length > 0 && currentWeekStart) {
    weeks.push({
      time: Math.floor(currentWeekStart.getTime() / 1000),
      open: currentWeek[0].open,
      high: Math.max(...currentWeek.map(c => c.high)),
      low: Math.min(...currentWeek.map(c => c.low)),
      close: currentWeek[currentWeek.length - 1].close,
      volume: currentWeek.reduce((sum, c) => sum + (c.volume || 0), 0) // Sum volume for the week
    });
  }

  return weeks;
}

// Helper function to aggregate daily candles into monthly candles
function aggregateMonthlyCandles(dailyCandles: any[]) {
  if (!dailyCandles.length) return [];

  const months: any[] = [];
  let currentMonth: any[] = [];
  let currentMonthStart: Date | null = null;

  for (const candle of dailyCandles) {
    const candleDate = new Date(candle.time * 1000);
    const monthStart = new Date(candleDate.getFullYear(), candleDate.getMonth(), 1);

    if (!currentMonthStart || monthStart.getTime() !== currentMonthStart.getTime()) {
      // New month started
      if (currentMonth.length > 0) {
        months.push({
          time: Math.floor(currentMonthStart!.getTime() / 1000),
          open: currentMonth[0].open,
          high: Math.max(...currentMonth.map(c => c.high)),
          low: Math.min(...currentMonth.map(c => c.low)),
          close: currentMonth[currentMonth.length - 1].close,
          volume: currentMonth.reduce((sum, c) => sum + (c.volume || 0), 0) // Sum volume for the month
        });
      }
      currentMonth = [candle];
      currentMonthStart = monthStart;
    } else {
      // Same month
      currentMonth.push(candle);
    }
  }

  // Add the last month
  if (currentMonth.length > 0 && currentMonthStart) {
    months.push({
      time: Math.floor(currentMonthStart.getTime() / 1000),
      open: currentMonth[0].open,
      high: Math.max(...currentMonth.map(c => c.high)),
      low: Math.min(...currentMonth.map(c => c.low)),
      close: currentMonth[currentMonth.length - 1].close,
      volume: currentMonth.reduce((sum, c) => sum + (c.volume || 0), 0) // Sum volume for the month
    });
  }

  return months;
}

function formatPrice(value: number | null | undefined): string {
  if (!Number.isFinite(Number(value))) return "Loading...";
  return Number(value).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function formatSigned(value: number | null | undefined, suffix = ""): string {
  if (!Number.isFinite(Number(value))) return "";
  const number = Number(value);
  const sign = number >= 0 ? "+" : "";
  return `${sign}${number.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}${suffix}`;
}



export default function App() {
  // Single timeframe control (combines interval + optimal range)
  const [timeframe, setTimeframe] = useState("5m"); // Default 5-minute
  const [seriesData, setSeriesData] = useState<any[]>([]); // candlestick array
  const [quote, setQuote] = useState<any>(null);
  const [dataError, setDataError] = useState("");
  const [socketConnected, setSocketConnected] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">("light"); // Theme state - default to light

  // Drawing tools state
  const [isDrawingEnabled, setIsDrawingEnabled] = useState(false);
  const [currentDrawingTool, setCurrentDrawingTool] = useState("trendline");
  const [chartRef, setChartRef] = useState(null);

  // Volume state
  const [showVolume, setShowVolume] = useState(false);
  const [volumeSeries, setVolumeSeries] = useState(null);

  // Responsive breakpoints
  const [windowWidth, setWindowWidth] = useState(window.innerWidth);
  const isMobile = windowWidth < 768;
  const isTablet = windowWidth >= 768 && windowWidth < 1024;
  const isDesktop = windowWidth >= 1024;

  // Infinite scroll state
  const [earliestDate, setEarliestDate] = useState(null); // earliest date loaded
  const [isLoadingOlder, setIsLoadingOlder] = useState(false); // loading indicator
  const [hasMoreData, setHasMoreData] = useState(true);

  // Live update tracking
  const [isLiveUpdate, setIsLiveUpdate] = useState(false);
  const [isLoadingPreviousData, setIsLoadingPreviousData] = useState(false);

  // Track the actual date range for refresh (to preserve loaded historical data)
  const [actualDateRange, setActualDateRange] = useState(null);

  // Ref to store the latest refresh function to avoid useEffect dependency issues
  const refreshFunctionRef = useRef(null); // whether more data exists

  // Yahoo Finance symbol for NIFTY 50.
  const symbol = "^NSEI";

  const updateQuoteFromResponse = (data: any) => {
    const meta = data?.meta;
    const price = Number(meta?.regularMarketPrice);
    if (!Number.isFinite(price)) return;

    setQuote({
      price,
      previousClose: Number(meta?.previousClose),
      regularMarketTime: Number(meta?.regularMarketTime),
      symbol: meta?.symbol || symbol,
      currency: meta?.currency || "INR"
    });
  };

  const getRequestErrorMessage = (error: any, fallback: string) => {
    return error?.response?.data?.message || error?.message || fallback;
  };

  const latestCandle = seriesData.length > 0 ? seriesData[seriesData.length - 1] : null;
  const displayPrice = Number.isFinite(Number(quote?.price))
    ? Number(quote.price)
    : latestCandle
      ? Number(latestCandle.close)
      : null;
  const previousClose = Number.isFinite(Number(quote?.previousClose))
    ? Number(quote.previousClose)
    : seriesData.length > 1
      ? Number(seriesData[seriesData.length - 2].close)
      : null;
  const priceChange =
    displayPrice !== null && previousClose !== null ? displayPrice - previousClose : null;
  const priceChangePercent =
    priceChange !== null && previousClose ? (priceChange / previousClose) * 100 : null;
  const priceColor = priceChange === null || priceChange >= 0 ? "#22c55e" : "#ef4444";

  // Toggle volume display (volume-only mode)
  const toggleVolume = () => {
    const newVolumeState = !showVolume;
    setShowVolume(newVolumeState);

    // Force chart recreation by clearing and resetting chart ref
    if (chartRef) {
      setChartRef(null);
      setTimeout(() => {
        // Chart will be recreated in useEffect
      }, 100);
    }

    console.log(`📊 Volume ${newVolumeState ? 'enabled' : 'disabled'} (volume-only mode)`);
  };

  // Helper function to update intraday candles
  const updateIntradayCandle = (liveCandle: any, config: any) => {
    // For intraday, we need to aggregate 1-minute data based on the timeframe
    const intervalMinutes = parseInt(config.interval);

    setSeriesData((prev) => {
      const next = [...prev];
      const lastIdx = next.length - 1;

      // Calculate the time bucket for this candle based on interval
      const candleTime = new Date(liveCandle.time * 1000);
      const bucketTime = new Date(candleTime);
      bucketTime.setMinutes(Math.floor(candleTime.getMinutes() / intervalMinutes) * intervalMinutes);
      bucketTime.setSeconds(0);
      bucketTime.setMilliseconds(0);
      const bucketTimestamp = Math.floor(bucketTime.getTime() / 1000);

      // If we have existing data and this candle belongs to the same time bucket, update it
      if (lastIdx >= 0 && next[lastIdx].time === bucketTimestamp) {
        next[lastIdx] = {
          time: bucketTimestamp,
          open: next[lastIdx].open, // Keep original open
          high: Math.max(next[lastIdx].high, Number(liveCandle.high)),
          low: Math.min(next[lastIdx].low, Number(liveCandle.low)),
          close: Number(liveCandle.close)
        };
        console.log(`📈 Updated ${config.interval} candle at time:`, bucketTimestamp);
      }
      // If this is a new time bucket, add it
      else if (lastIdx < 0 || next[lastIdx].time < bucketTimestamp) {
        next.push({
          time: bucketTimestamp,
          open: Number(liveCandle.open),
          high: Number(liveCandle.high),
          low: Number(liveCandle.low),
          close: Number(liveCandle.close)
        });
        console.log(`📊 Added new ${config.interval} candle at time:`, bucketTimestamp);
      }

      return next;
    });
  };

  // Helper function to update historical candles (1D, 1W, 1M)
  const updateHistoricalCandle = (liveCandle: any, config: any) => {
    setSeriesData((prev) => {
      const next = [...prev];
      const lastIdx = next.length - 1;

      const candleTime = new Date(liveCandle.time * 1000);
      let bucketTime;

      // Calculate the time bucket based on timeframe
      if (config.interval === "1D") {
        bucketTime = new Date(candleTime);
        bucketTime.setHours(0, 0, 0, 0); // Start of day
      } else if (config.interval === "1W") {
        bucketTime = new Date(candleTime);
        bucketTime.setDate(candleTime.getDate() - candleTime.getDay()); // Start of week
        bucketTime.setHours(0, 0, 0, 0);
      } else if (config.interval === "1M") {
        bucketTime = new Date(candleTime.getFullYear(), candleTime.getMonth(), 1); // Start of month
      }

      const bucketTimestamp = Math.floor(bucketTime.getTime() / 1000);

      // If we have existing data and this candle belongs to the same time bucket, update it
      if (lastIdx >= 0 && next[lastIdx].time === bucketTimestamp) {
        next[lastIdx] = {
          time: bucketTimestamp,
          open: next[lastIdx].open, // Keep original open
          high: Math.max(next[lastIdx].high, Number(liveCandle.high)),
          low: Math.min(next[lastIdx].low, Number(liveCandle.low)),
          close: Number(liveCandle.close)
        };
        console.log(`📈 Updated ${config.interval} candle at time:`, bucketTimestamp);
      }
      // If this is a new time bucket, add it
      else if (lastIdx < 0 || next[lastIdx].time < bucketTimestamp) {
        next.push({
          time: bucketTimestamp,
          open: Number(liveCandle.open),
          high: Number(liveCandle.high),
          low: Number(liveCandle.low),
          close: Number(liveCandle.close)
        });
        console.log(`📊 Added new ${config.interval} candle at time:`, bucketTimestamp);
      }

      return next;
    });
  };

  // Load previous chart data using the current interval's Yahoo lookback window.
  const loadOlderData = async (): Promise<void> => {
    console.log(`📊 🎯 Load Previous Chart clicked - earliestDate: ${earliestDate?.toISOString()}, isLoading: ${isLoadingOlder}, hasMore: ${hasMoreData}`);

    if (!earliestDate || isLoadingOlder || !hasMoreData) {
      console.log(`📊 ❌ Skipping load - missing conditions`);
      return;
    }

    setIsLoadingOlder(true);
    setIsLoadingPreviousData(true);
    console.log(`📊 🚀 Loading previous ${getTimeframeConfig(timeframe).days} days before ${earliestDate.toISOString()}`);

    try {
      const config = getChartConfig(timeframe);

      // Only load previous chart for intraday data
      if (config.endpoint !== "intraday") {
        console.log(`📊 Load Previous Chart only available for intraday timeframes`);
        setIsLoadingOlder(false);
        return;
      }

      // Yahoo pattern: fromDate = earliestDate - configured days, toDate = earliestDate - 1 day
      const newToDate = new Date(earliestDate);
      newToDate.setDate(newToDate.getDate() - 1); // Don't overlap with existing data

      const newFromDate = new Date(newToDate);
      newFromDate.setDate(newFromDate.getDate() - config.days);

      // Check if we've gone too far back (limit to 2 years for performance)
      const twoYearsAgo = new Date();
      twoYearsAgo.setFullYear(twoYearsAgo.getFullYear() - 2);
      if (newFromDate < twoYearsAgo) {
        console.log(`📜 Reached 2-year historical data limit`);
        setHasMoreData(false);
        setIsLoadingOlder(false);
        return;
      }

      const body = {
        symbol,
        interval: config.interval,
        oi: false,
        fromDate: formatDate(newFromDate),
        toDate: formatDate(newToDate)
      };

      console.log(`📊 Fetching previous chart data (${config.interval}m):`, {
        from: formatDate(newFromDate),
        to: formatDate(newToDate),
        days: Math.ceil((newToDate.getTime() - newFromDate.getTime()) / (1000 * 60 * 60 * 24))
      });

      const response = await axios.post(`${BACKEND}/api/intraday`, body);
      const data = response.data;
      updateQuoteFromResponse(data);
      setDataError("");

      if (!data.timestamp || !Array.isArray(data.timestamp) || data.timestamp.length === 0) {
        console.log(`📜 No more historical data available for this period`);
        setHasMoreData(false);
        setIsLoadingOlder(false);
        return;
      }

      // Process older candles with volume
      let olderCandles = data.timestamp.map((t: any, i: number) => ({
        time: Math.floor(Number(t)),
        open: Number(data.open[i]),
        high: Number(data.high[i]),
        low: Number(data.low[i]),
        close: Number(data.close[i]),
        volume: Number(data.volume?.[i] || 0)
      }));

      console.log(`📊 ✅ Loaded ${olderCandles.length} previous candles from ${formatDate(newFromDate)} to ${formatDate(newToDate)}`);

      // Sort by time to ensure proper order
      olderCandles.sort((a, b) => a.time - b.time);

      // Store current visible range before updating data
      const currentVisibleRange = chartRef?.timeScale?.()?.getVisibleRange?.();
      console.log(`📊 Current visible range before load:`, currentVisibleRange);

      // Mark as loading previous data to preserve view
      setIsLiveUpdate(false); // Ensure this is not treated as live update

      // Prepend older candles to existing data (Sensibull-style)
      setSeriesData(prevData => {
        const newData = [...olderCandles, ...prevData];
        console.log(`📊 Total candles after load: ${newData.length}`);
        return newData;
      });

      setEarliestDate(newFromDate);

      // Note: Don't update actualDateRange here as it would break refresh
      // The refresh function should always use standard API limits, not extended ranges
      console.log(`📊 Extended data range now from ${formatDate(newFromDate)} (but refresh will use standard range)`);

      // Show the newly loaded data by scrolling to a position that shows both old and new data
      if (chartRef?.timeScale) {
        setTimeout(() => {
          try {
            // Calculate a good position to show some of the newly loaded data
            const totalCandles = olderCandles.length + seriesData.length;
            const newDataRatio = olderCandles.length / totalCandles;

            if (newDataRatio > 0.1) { // If we loaded significant amount of new data
              // Scroll to show some of the newly loaded data (about 20% from the start)
              chartRef.timeScale().scrollToPosition(newDataRatio * 0.2, false);
              console.log(`📊 Scrolled to show newly loaded previous data (${olderCandles.length} candles)`);
            } else if (currentVisibleRange) {
              // If not much new data, try to restore original view
              chartRef.timeScale().setVisibleRange(currentVisibleRange);
              console.log(`📊 Restored original visible range`);
            }
          } catch (error) {
            console.log(`📊 Could not adjust view after loading previous data:`, error);
            // Fallback: just fit content to show all data
            try {
              chartRef.timeScale().fitContent();
            } catch (fitError) {
              console.log(`📊 Could not fit content either:`, fitError);
            }
          }
        }, 300);
      }

    } catch (error) {
      console.error(`❌ Failed to load older data:`, error);
      setDataError(`Could not load older ${timeframe} data: ${getRequestErrorMessage(error, "Yahoo request failed")}`);
      // Don't disable hasMoreData on error, allow retry
    } finally {
      setIsLoadingOlder(false);
      setTimeout(() => setIsLoadingPreviousData(false), 500); // Reset after view is restored
    }
  };

  // Auto-refresh function for live data (5-second updates)
  const refreshChartData = useCallback(async () => {
    console.log(`🔄 Auto-refreshing ${timeframe} data...`);
    console.log(`🔄 Current timeframe config:`, getTimeframeConfig(timeframe));

    try {
      // For live updates, use the configured Yahoo range for intraday and 5 years for historical.
      // Don't use the extended actualDateRange for refresh as it can be too large for the API
      const config = getChartConfig(timeframe);

      console.log(`🔄 Using config for live refresh:`, config);
      console.log(`🔄 Note: Using standard range for refresh, not extended range:`, actualDateRange);

      if (config.endpoint === "historical") {
        // For 1D, 1W, 1M - use /historical endpoint for daily data
        const body = {
          symbol,
          oi: false,
          timeframe: timeframe, // Pass timeframe for aggregation
          fromDate: config.fromDate,
          toDate: config.toDate
        };

        console.log(`🔄 Historical refresh request:`, body);
        const response = await axios.post(`${BACKEND}/api/historical`, body);
        const data = response.data;
        updateQuoteFromResponse(data);
        setDataError("");

        if (data.timestamp && Array.isArray(data.timestamp) && data.timestamp.length > 0) {
          let refreshedCandles = data.timestamp.map((time: number, index: number) => ({
            time,
            open: Number(data.open[index]),
            high: Number(data.high[index]),
            low: Number(data.low[index]),
            close: Number(data.close[index]),
            volume: Number(data.volume?.[index] || 0)
          }));

          // Aggregate daily data for weekly/monthly timeframes
          if (timeframe === "1W") {
            refreshedCandles = aggregateWeeklyCandles(refreshedCandles);
          } else if (timeframe === "1M") {
            refreshedCandles = aggregateMonthlyCandles(refreshedCandles);
          }

          // Update chart data (preserve zoom/scroll position)
          setIsLiveUpdate(true);
          setSeriesData(refreshedCandles);
          setTimeout(() => setIsLiveUpdate(false), 100); // Reset after update
          console.log(`🔄 Refreshed ${refreshedCandles.length} ${timeframe} candles from /historical (zoom preserved)`);
        }
      } else {
        // For intraday timeframes - use /intraday endpoint
        const body = {
          symbol,
          interval: config.interval, // "1", "5", "60", "120"
          oi: false,
          fromDate: config.fromDate,
          toDate: config.toDate
        };

        console.log(`🔄 Intraday refresh request:`, body);
        const response = await axios.post(`${BACKEND}/api/intraday`, body);
        const data = response.data;
        updateQuoteFromResponse(data);
        setDataError("");

        if (data.timestamp && Array.isArray(data.timestamp) && data.timestamp.length > 0) {
          let refreshedCandles = data.timestamp.map((time: number, index: number) => ({
            time,
            open: Number(data.open[index]),
            high: Number(data.high[index]),
            low: Number(data.low[index]),
            close: Number(data.close[index]),
            volume: Number(data.volume?.[index] || 0)
          }));

          console.log(`🔄 Refreshed ${refreshedCandles.length} ${timeframe} candles from /intraday`);

          // Smart data merging: if we have more data than the refresh period, merge intelligently
          setSeriesData(prevData => {
            if (prevData.length > refreshedCandles.length * 1.5) {
              // We have extended data from "Load Previous", merge the refreshed data
              const refreshStartTime = Math.min(...refreshedCandles.map(c => c.time));

              // Keep older data that's before the refresh period
              const olderData = prevData.filter(candle => candle.time < refreshStartTime);

              // Combine older data with refreshed data
              const mergedData = [...olderData, ...refreshedCandles].sort((a, b) => a.time - b.time);

              console.log(`🔄 Merged data: ${olderData.length} older + ${refreshedCandles.length} refreshed = ${mergedData.length} total candles`);
              return mergedData;
            } else {
              // No extended data or small dataset, just use refreshed data
              console.log(`🔄 Using refreshed data only: ${refreshedCandles.length} candles`);
              return refreshedCandles;
            }
          });

          setIsLiveUpdate(true);
          setTimeout(() => setIsLiveUpdate(false), 100); // Reset after update
        }
      }
    } catch (error) {
      console.error(`🚨 Auto-refresh failed for ${timeframe}:`, error);
      setDataError(`Live ${timeframe} update failed: ${getRequestErrorMessage(error, "Yahoo request failed")}. Retrying automatically.`);
      if (error.response) {
        console.error(`🚨 Response status: ${error.response.status}`);
        console.error(`🚨 Response data:`, error.response.data);

        // Log additional context for 400 errors
        if (error.response.status === 400) {
          console.log(`🔄 Refresh failed - this may be due to API limits or unsupported parameters`);
        }

        // Special handling for 60m timeframe errors
        if (timeframe === "60m" && error.response.status === 400) {
          console.error(`🚨 60m timeframe error - Yahoo may be rejecting this interval or date range`);
          console.error(`🚨 Consider switching to a different timeframe or contact API provider`);
        }
      }
    }
  }, [timeframe, symbol, actualDateRange]);

  // Update refresh function ref whenever it changes
  useEffect(() => {
    refreshFunctionRef.current = refreshChartData;
  }, [refreshChartData]);

  // preload history on interval/range change
  useEffect(() => {
    let active = true;

    async function loadHistory() {
      setSeriesData([]);
      setEarliestDate(null);
      setHasMoreData(true);
      setIsLiveUpdate(false); // Ensure initial load is not marked as live update
      setActualDateRange(null); // Reset date range for new timeframe
      console.log(`📊 Loading ${timeframe} data for symbol ${symbol}`);

      try {
        // Get chart configuration using timeframe
        const config = getChartConfig(timeframe);
        console.log(`📈 Chart config:`, config);

        // Set initial date range for refresh tracking
        setActualDateRange({
          fromDate: config.fromDate,
          toDate: config.toDate,
          endpoint: config.endpoint
        });

        if (config.endpoint === "historical") {
          // Historical endpoint for 1D/1W/1M data (5 years)
          const body = {
            symbol,
            oi: false,
            timeframe: timeframe, // Pass timeframe for aggregation
            fromDate: config.fromDate,
            toDate: config.toDate
          };

          console.log(`📈 Historical API request (${timeframe}):`, body);
          const response = await axios.post(`${BACKEND}/api/historical`, body);
          if (!active) return;

          const data = response.data;
          updateQuoteFromResponse(data);

          // Check if we got valid data
          if (!data.timestamp || !Array.isArray(data.timestamp)) {
            throw new Error("Invalid data format received from Yahoo API");
          }

          // Process Yahoo-compatible response format (daily candles from /historical)
          let candles = (data.timestamp || []).map((t: any, i: number) => ({
            time: Math.floor(Number(t)), // Convert scientific notation if needed
            open: Number(data.open[i]),
            high: Number(data.high[i]),
            low: Number(data.low[i]),
            close: Number(data.close[i]),
            volume: Number(data.volume?.[i] || 0) // Include volume data
          }));

          // Aggregate daily data for weekly/monthly timeframes
          if (timeframe === "1W") {
            candles = aggregateWeeklyCandles(candles);
            console.log(`📊 ✅ Aggregated ${candles.length} weekly candles from ${data.timestamp.length} daily candles`);
          } else if (timeframe === "1M") {
            candles = aggregateMonthlyCandles(candles);
            console.log(`📊 ✅ Aggregated ${candles.length} monthly candles from ${data.timestamp.length} daily candles`);
          } else {
            console.log(`📊 ✅ Loaded ${candles.length} daily candles for ${timeframe}`);
          }

          setSeriesData(candles);

          // Set earliest date for infinite scroll (for all data types)
          if (candles.length > 0) {
            const earliestTimestamp = Math.min(...candles.map(c => c.time));
            const earliestDateObj = new Date(earliestTimestamp * 1000);
            setEarliestDate(earliestDateObj);
            console.log(`📅 Set earliest date to: ${earliestDateObj.toISOString()}`);
          }
        }
        else if (config.endpoint === "intraday") {
          // Intraday endpoint for minute-based data
          const body = {
            symbol,
            interval: config.interval, // "1", "5", "60", "120"
            oi: false,
            fromDate: config.fromDate,
            toDate: config.toDate
          };

          console.log(`📊 Intraday API request:`, body);
          const response = await axios.post(`${BACKEND}/api/intraday`, body);
          if (!active) return;

          const data = response.data;
          updateQuoteFromResponse(data);

          // Check if we got valid data
          if (!data.timestamp || !Array.isArray(data.timestamp)) {
            throw new Error("Invalid data format received from Yahoo API");
          }

          // Process Yahoo-compatible response format with volume
          let candles = (data.timestamp || []).map((t: any, i: number) => ({
            time: Math.floor(Number(t)), // UNIX epoch seconds
            open: Number(data.open[i]),
            high: Number(data.high[i]),
            low: Number(data.low[i]),
            close: Number(data.close[i]),
            volume: Number(data.volume?.[i] || 0) // Include volume data
          }));

          console.log(`📊 Loaded ${candles.length} intraday candles (${config.interval}m interval)`);

          setSeriesData(candles);

          // Set earliest date for infinite scroll (only for intraday)
          if (candles.length > 0) {
            const earliestTimestamp = Math.min(...candles.map(c => c.time));
            const earliestDateObj = new Date(earliestTimestamp * 1000);
            setEarliestDate(earliestDateObj);
            console.log(`📅 Set earliest date to: ${earliestDateObj.toISOString()}`);
          }
        }
      } catch (error) {
        console.error(`❌ Failed to load ${timeframe} data:`, error);
      }
    }

    loadHistory();
    return () => {
      active = false;
    };
  }, [timeframe]);

  // Auto-refresh timer for live updates (5-second intervals for ALL timeframes)
  useEffect(() => {
    let refreshInterval: NodeJS.Timeout;

    // Set up 5-second auto-refresh for ALL timeframes
    refreshInterval = setInterval(() => {
      console.log(`🔄 Triggering refresh for ${timeframe}...`);
      // Use ref to call the latest refresh function without dependency issues
      if (refreshFunctionRef.current) {
        refreshFunctionRef.current();
      }
    }, 5000); // 5 seconds
    console.log(`🔄 Auto-refresh enabled for ${timeframe} (every 5 seconds)`);

    return () => {
      if (refreshInterval) {
        clearInterval(refreshInterval);
        console.log(`🔄 Auto-refresh disabled for ${timeframe}`);
      }
    };
  }, [timeframe]); // Remove refreshChartData dependency to prevent restart on date range changes

  // Socket connection disabled - using 5-second polling for all timeframes
  // This provides more reliable and consistent updates for all timeframes
  useEffect(() => {
    console.log(`🔗 Using 5-second polling for live updates (socket disabled)`);
    setSocketConnected(true); // Set as connected for UI purposes

    return () => {
      console.log(`🔗 Polling cleanup for ${timeframe}`);
    };
  }, [timeframe]);

  // Window resize listener for responsive design
  useEffect(() => {
    const handleResize = () => {
      setWindowWidth(window.innerWidth);
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Sensibull-style theme
  const getThemeStyles = () => {
    return theme === "dark" ? {
      background: "#1a1a1a",
      textColor: "#ffffff",
      borderColor: "#333333",
      buttonBg: "#2a2a2a",
      buttonHover: "#3a3a3a",
      activeBg: "#0066cc",
      activeColor: "#ffffff"
    } : {
      background: "#ffffff",
      textColor: "#333333",
      borderColor: "#e0e0e0",
      buttonBg: "#f8f9fa",
      buttonHover: "#e9ecef",
      activeBg: "#0066cc",
      activeColor: "#ffffff"
    };
  };

  const themeStyles = getThemeStyles();

  return (
    <div style={{
      display: "flex",
      flexDirection: "column",
      width: "100vw",
      height: "100vh",
      overflow: "hidden",
      fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
      background: themeStyles.background,
      color: themeStyles.textColor
    }}>
      {/* Top connected row - NIFTY + Timeframe + Mode */}
      <div style={{
        display: "flex",
        alignItems: "center",
        background: themeStyles.background,
        borderBottom: `1px solid ${themeStyles.borderColor}`,
        padding: isMobile ? "8px 12px" : "12px 16px",
        gap: isMobile ? "8px" : "16px",
        flexWrap: "wrap",
        minHeight: isMobile ? "48px" : "56px",
        zIndex: 10
      }}>
        {/* NIFTY 50 with price */}
        <div style={{
          display: "flex",
          alignItems: "center",
          gap: isMobile ? "4px" : "8px",
          flexShrink: 0
        }}>
          <h3 style={{
            margin: 0,
            color: themeStyles.textColor,
            fontSize: isMobile ? "14px" : "16px",
            fontWeight: "600"
          }}>
            NIFTY 50
          </h3>
          <span style={{
            fontSize: isMobile ? "12px" : "14px",
            color: priceColor,
            fontWeight: "500",
            whiteSpace: "nowrap"
          }}>
            {displayPrice === null
              ? "Loading..."
              : isMobile
                ? formatPrice(displayPrice)
                : priceChange === null
                  ? formatPrice(displayPrice)
                  : `${formatPrice(displayPrice)} ${formatSigned(priceChange)} (${formatSigned(priceChangePercent, "%")})`}
          </span>
        </div>

        {/* Timeframe Dropdown */}
        <div style={{
          display: "flex",
          alignItems: "center",
          gap: "8px",
          flex: 1
        }}>
          <label style={{
            color: themeStyles.textColor,
            fontSize: isMobile ? "12px" : "14px",
            fontWeight: "500"
          }}>
            Timeframe:
          </label>
          <select
            value={timeframe}
            onChange={(e) => setTimeframe(e.target.value)}
            style={{
              background: themeStyles.background,
              color: themeStyles.textColor,
              border: `1px solid ${themeStyles.borderColor}`,
              borderRadius: "4px",
              padding: isMobile ? "4px 8px" : "6px 12px",
              fontSize: isMobile ? "12px" : "14px",
              fontWeight: "500",
              cursor: "pointer",
              outline: "none",
              minWidth: isMobile ? "80px" : "100px",
              fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
            }}
          >
            {timeframes.map((tf) => (
              <option key={tf.value} value={tf.value}>
                {tf.label}
              </option>
            ))}
          </select>
        </div>

        {/* Theme toggle */}
        <button
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          style={{
            background: themeStyles.buttonBg,
            color: themeStyles.textColor,
            border: `1px solid ${themeStyles.borderColor}`,
            borderRadius: "4px",
            padding: isMobile ? "4px 8px" : "6px 12px",
            fontSize: isMobile ? "11px" : "12px",
            cursor: "pointer",
            transition: "all 0.15s ease",
            fontWeight: "400",
            fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
            flexShrink: 0
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = themeStyles.buttonHover;
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = themeStyles.buttonBg;
          }}
        >
          {isMobile ? (theme === "dark" ? "🌞" : "🌙") : (theme === "dark" ? "🌞 Light" : "🌙 Dark")}
        </button>
      </div>

      {/* Main content area - Left column + Chart */}
      <div style={{
        display: "flex",
        flex: 1,
        overflow: "hidden",
        minHeight: 0 // Important for flex child to shrink properly
      }}>
        {/* Left connected column - Tools */}
        <div style={{
          display: "flex",
          flexDirection: "column",
          background: themeStyles.background,
          borderRight: `1px solid ${themeStyles.borderColor}`,
          width: isMobile ? "60px" : isTablet ? "120px" : "200px",
          padding: isMobile ? "8px 4px" : "12px 8px",
          gap: "6px",
          zIndex: 5,
          minHeight: 0, // Important for flex child
          height: "100%"
        }}>
          {/* Drawing Tools */}
          <div style={{
            borderBottom: `1px solid ${themeStyles.borderColor}`,
            paddingBottom: '8px'
          }}>
            <DrawingToolsButton
              onToolChange={setCurrentDrawingTool}
              onDrawingToggle={setIsDrawingEnabled}
              isDrawingEnabled={isDrawingEnabled}
              currentTool={currentDrawingTool}
              theme={theme}
              isMobile={isMobile}
              isTablet={isTablet}
              onClearDrawings={() => {
                try {
                  if (window.clearDrawings) {
                    window.clearDrawings();
                    console.log("🎨 Cleared all drawings");
                  } else {
                    console.log("🎨 No clearDrawings function available");
                  }
                } catch (error) {
                  console.error("🎨 Error clearing drawings:", error);
                }
              }}
            />
          </div>

          {/* Indicators */}
          <div style={{
            borderBottom: `1px solid ${themeStyles.borderColor}`,
            paddingBottom: '8px'
          }}>
            <IndicatorsDropdown
              chart={chartRef}
              seriesData={seriesData}
              theme={theme}
              isMobile={isMobile}
              isTablet={isTablet}
            />
          </div>

          {/* Volume Toggle */}
          <button
            onClick={toggleVolume}
            style={{
              width: '100%',
              fontSize: isMobile ? '10px' : isTablet ? '11px' : '13px',
              padding: isMobile ? '8px 2px' : isTablet ? '10px 4px' : '12px 12px',
              borderRadius: '6px',
              background: showVolume ? '#0066cc' : themeStyles.buttonBg,
              color: showVolume ? '#ffffff' : themeStyles.textColor,
              border: showVolume ? '1px solid #0066cc' : `1px solid ${themeStyles.borderColor}`,
              cursor: 'pointer',
              transition: 'all 0.15s ease',
              fontWeight: showVolume ? '600' : '500',
              fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: isMobile ? '1px' : isTablet ? '2px' : '6px',
              boxShadow: showVolume ? '0 2px 8px rgba(0, 102, 204, 0.3)' : 'none'
            }}
            onMouseEnter={(e) => {
              if (!showVolume) {
                e.currentTarget.style.background = themeStyles.buttonHover;
              } else {
                e.currentTarget.style.background = '#0052a3';
              }
            }}
            onMouseLeave={(e) => {
              if (!showVolume) {
                e.currentTarget.style.background = themeStyles.buttonBg;
              } else {
                e.currentTarget.style.background = '#0066cc';
              }
            }}
          >
            <span style={{ fontSize: isMobile ? '12px' : isTablet ? '14px' : '16px' }}>📊</span>
            {isDesktop && <span>{showVolume ? 'Volume ON' : 'Volume'}</span>}
            {isTablet && <span>{showVolume ? 'ON' : 'Vol'}</span>}
          </button>

          {/* Manual Refresh Button - For testing */}
          <button
            onClick={() => {
              console.log(`🔄 Manual refresh triggered for ${timeframe}`);
              refreshChartData();
            }}
            style={{
              width: '100%',
              fontSize: isMobile ? '9px' : isTablet ? '10px' : '12px',
              padding: isMobile ? '6px 2px' : isTablet ? '6px 4px' : '8px 12px',
              borderRadius: '6px',
              background: 'rgba(59, 130, 246, 0.2)',
              color: '#3b82f6',
              border: '1px solid rgba(59, 130, 246, 0.3)',
              cursor: 'pointer',
              fontWeight: '500',
              transition: 'all 0.2s ease',
              fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
              textAlign: 'center'
            }}
          >
            {isMobile ? '🔄' : isTablet ? 'Refresh' : 'Manual Refresh'}
          </button>

          {/* Load Previous Chart - Only for intraday */}
          {getTimeframeConfig(timeframe).endpoint === "intraday" && (
            <button
              onClick={loadOlderData}
              disabled={isLoadingOlder || !hasMoreData}
              style={{
                width: '100%',
                fontSize: isMobile ? '9px' : isTablet ? '10px' : '12px',
                padding: isMobile ? '6px 2px' : isTablet ? '6px 4px' : '8px 12px',
                borderRadius: '6px',
                background: isLoadingOlder ? 'rgba(59, 130, 246, 0.2)' : 'rgba(34, 197, 94, 0.2)',
                color: isLoadingOlder ? '#3b82f6' : '#22c55e',
                border: `1px solid ${isLoadingOlder ? 'rgba(59, 130, 246, 0.3)' : 'rgba(34, 197, 94, 0.3)'}`,
                cursor: isLoadingOlder || !hasMoreData ? 'not-allowed' : 'pointer',
                opacity: !hasMoreData ? 0.5 : 1,
                fontWeight: '500',
                transition: 'all 0.2s ease',
                fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
                textAlign: 'center'
              }}
            >
              {isLoadingOlder ? (isMobile ? '⏳' : 'Loading...') : (isMobile ? '📥' : isTablet ? `Load ${getTimeframeConfig(timeframe).days}d` : `Load Previous ${getTimeframeConfig(timeframe).days}d`)}
            </button>
          )}

          {/* Feature Status */}
          <div style={{
            borderTop: `1px solid ${themeStyles.borderColor}`,
            paddingTop: '8px',
            marginTop: 'auto',
            fontSize: isMobile ? '7px' : isTablet ? '8px' : '10px',
            color: themeStyles.textColor
          }}>
            {/* Current timeframe info */}
            <div style={{ marginBottom: '4px', textAlign: 'center' }}>
              <strong>{timeframe}</strong> - {getTimeframeConfig(timeframe).endpoint}
            </div>

            {/* Feature status indicators */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: isMobile ? '1px' : '2px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: isMobile ? '2px' : '4px' }}>
                <span style={{ color: '#22c55e' }}>✅</span>
                <span>{isMobile ? 'Live' : isTablet ? 'Live (5s)' : 'Live Updates (5s)'}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: isMobile ? '2px' : '4px' }}>
                <span style={{ color: '#22c55e' }}>✅</span>
                <span>{isMobile ? 'Vol' : isTablet ? 'Volume' : 'Volume Data'}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: isMobile ? '2px' : '4px' }}>
                <span style={{ color: '#22c55e' }}>✅</span>
                <span>{isMobile ? 'Draw' : isTablet ? 'Drawing' : 'Drawing Tools'}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: isMobile ? '2px' : '4px' }}>
                <span style={{ color: '#22c55e' }}>✅</span>
                <span>{isMobile ? 'Zoom' : isTablet ? 'Zoom' : 'Zoom Preserve'}</span>
              </div>
              {getTimeframeConfig(timeframe).endpoint === "intraday" && (
                <div style={{ display: 'flex', alignItems: 'center', gap: isMobile ? '2px' : '4px' }}>
                  <span style={{ color: '#22c55e' }}>✅</span>
                  <span>{isMobile ? 'Load' : isTablet ? 'Load Prev' : 'Load Previous'}</span>
                </div>
              )}
            </div>

            {/* Connection Status */}
            <div style={{
              display: 'flex',
              justifyContent: 'center',
              marginTop: '8px'
            }}>
              <span style={{
                fontSize: isMobile ? '8px' : isTablet ? '9px' : '11px',
                padding: '4px 8px',
                borderRadius: '12px',
                background: 'rgba(34, 197, 94, 0.2)',
                color: '#22c55e',
                border: '1px solid rgba(34, 197, 94, 0.3)',
                display: 'flex',
                alignItems: 'center',
                gap: '4px'
              }}>
                <div style={{
                  width: '4px',
                  height: '4px',
                  borderRadius: '50%',
                  background: '#22c55e',
                  animation: 'pulse 2s infinite'
                }}></div>
                {!isMobile && 'LIVE'}
              </span>
            </div>
          </div>
        </div>

        {/* Chart area - fills remaining space */}
        <div style={{
          flex: 1,
          position: "relative",
          overflow: "hidden",
          height: "100%",
          minHeight: 0 // Important for flex child to shrink
        }}>
          <Chart
            key={`chart-${showVolume ? 'volume' : 'candles'}`} // Force re-render on volume toggle
            data={seriesData}
            height="100%"
            theme={theme}
            timeframe={timeframe}
            isDrawingEnabled={isDrawingEnabled}
            drawingTool={currentDrawingTool}
            showVolume={showVolume}
            volumeOnly={showVolume} // Volume-only mode when volume is enabled
            isLiveUpdate={isLiveUpdate} // Preserve zoom/scroll on live updates
            isLoadingPrevious={isLoadingPreviousData} // Preserve view when loading previous data
            onDrawingComplete={(drawing) => {
              console.log("📝 Drawing completed:", drawing);
            }}
            onChartReady={(chart) => {
              setChartRef(chart);
            }}
            onVolumeSeriesReady={(series) => {
              setVolumeSeries(series);
            }}
          />
        </div>
      </div>
    </div>
  );
}
