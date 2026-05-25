/**
 * Candle Aggregation Utilities for 1D, 1W, 1M timeframes
 * Aggregates daily candles into weekly and monthly candles
 */

/**
 * Aggregate daily candles into weekly candles
 * @param {Array} dailyCandles - Array of daily OHLCV candles
 * @returns {Array} Weekly candles
 */
export function aggregateToWeekly(dailyCandles) {
  if (!dailyCandles || dailyCandles.length === 0) return [];

  const weeklyCandles = [];
  let currentWeek = null;

  dailyCandles.forEach((candle) => {
    const date = new Date(candle.time * 1000);
    
    // Get Monday of the week (ISO week)
    const dayOfWeek = date.getDay();
    const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek; // Sunday = 0, Monday = 1
    const monday = new Date(date);
    monday.setDate(date.getDate() + mondayOffset);
    monday.setHours(0, 0, 0, 0);
    
    const weekKey = monday.getTime();

    if (!currentWeek || currentWeek.weekKey !== weekKey) {
      // Start new week
      if (currentWeek) {
        weeklyCandles.push({
          time: Math.floor(currentWeek.weekKey / 1000),
          open: currentWeek.open,
          high: currentWeek.high,
          low: currentWeek.low,
          close: currentWeek.close,
          volume: currentWeek.volume || 0
        });
      }

      currentWeek = {
        weekKey,
        open: candle.open,
        high: candle.high,
        low: candle.low,
        close: candle.close,
        volume: candle.volume || 0
      };
    } else {
      // Update current week
      currentWeek.high = Math.max(currentWeek.high, candle.high);
      currentWeek.low = Math.min(currentWeek.low, candle.low);
      currentWeek.close = candle.close; // Last close of the week
      currentWeek.volume += (candle.volume || 0);
    }
  });

  // Add the last week
  if (currentWeek) {
    weeklyCandles.push({
      time: Math.floor(currentWeek.weekKey / 1000),
      open: currentWeek.open,
      high: currentWeek.high,
      low: currentWeek.low,
      close: currentWeek.close,
      volume: currentWeek.volume || 0
    });
  }

  return weeklyCandles;
}

/**
 * Aggregate daily candles into monthly candles
 * @param {Array} dailyCandles - Array of daily OHLCV candles
 * @returns {Array} Monthly candles
 */
export function aggregateToMonthly(dailyCandles) {
  if (!dailyCandles || dailyCandles.length === 0) return [];

  const monthlyCandles = [];
  let currentMonth = null;

  dailyCandles.forEach((candle) => {
    const date = new Date(candle.time * 1000);
    
    // Get first day of the month
    const firstDayOfMonth = new Date(date.getFullYear(), date.getMonth(), 1);
    const monthKey = firstDayOfMonth.getTime();

    if (!currentMonth || currentMonth.monthKey !== monthKey) {
      // Start new month
      if (currentMonth) {
        monthlyCandles.push({
          time: Math.floor(currentMonth.monthKey / 1000),
          open: currentMonth.open,
          high: currentMonth.high,
          low: currentMonth.low,
          close: currentMonth.close,
          volume: currentMonth.volume || 0
        });
      }

      currentMonth = {
        monthKey,
        open: candle.open,
        high: candle.high,
        low: candle.low,
        close: candle.close,
        volume: candle.volume || 0
      };
    } else {
      // Update current month
      currentMonth.high = Math.max(currentMonth.high, candle.high);
      currentMonth.low = Math.min(currentMonth.low, candle.low);
      currentMonth.close = candle.close; // Last close of the month
      currentMonth.volume += (candle.volume || 0);
    }
  });

  // Add the last month
  if (currentMonth) {
    monthlyCandles.push({
      time: Math.floor(currentMonth.monthKey / 1000),
      open: currentMonth.open,
      high: currentMonth.high,
      low: currentMonth.low,
      close: currentMonth.close,
      volume: currentMonth.volume || 0
    });
  }

  return monthlyCandles;
}

/**
 * Generate date range for 5 years of historical data
 * @returns {Object} { fromDate, toDate } in YYYY-MM-DD format
 */
export function getFiveYearDateRange() {
  const today = new Date();
  const fiveYearsAgo = new Date(today);
  fiveYearsAgo.setFullYear(today.getFullYear() - 5);

  const formatDate = (date) => {
    return date.toISOString().split('T')[0]; // YYYY-MM-DD
  };

  return {
    fromDate: formatDate(fiveYearsAgo),
    toDate: formatDate(today)
  };
}

/**
 * Process historical data based on timeframe
 * @param {Array} dailyCandles - Raw daily candles from the market data API
 * @param {string} timeframe - "1D", "1W", or "1M"
 * @returns {Array} Processed candles
 */
export function processHistoricalData(dailyCandles, timeframe) {
  if (!dailyCandles || dailyCandles.length === 0) return [];

  // Sort by time to ensure proper order
  const sortedCandles = [...dailyCandles].sort((a, b) => a.time - b.time);

  switch (timeframe) {
    case "1D":
      return sortedCandles; // Use daily candles as-is
    case "1W":
      return aggregateToWeekly(sortedCandles);
    case "1M":
      return aggregateToMonthly(sortedCandles);
    default:
      console.warn(`⚠️ Unknown timeframe: ${timeframe}, returning daily candles`);
      return sortedCandles;
  }
}
