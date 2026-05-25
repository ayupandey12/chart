/**
 * Technical Indicators for Trading Charts
 * Calculates various technical indicators from OHLCV data
 */

/**
 * Simple Moving Average (SMA)
 * @param {Array} prices - Array of price values
 * @param {number} period - Period for SMA calculation
 * @returns {Array} SMA values
 */
export function calculateSMA(prices, period) {
  const sma = [];
  for (let i = 0; i < prices.length; i++) {
    if (i < period - 1) {
      sma.push(null); // Not enough data points
    } else {
      const sum = prices.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0);
      sma.push(sum / period);
    }
  }
  return sma;
}

/**
 * Exponential Moving Average (EMA)
 * @param {Array} prices - Array of price values
 * @param {number} period - Period for EMA calculation
 * @returns {Array} EMA values
 */
export function calculateEMA(prices, period) {
  const k = 2 / (period + 1);
  const ema = [];
  
  // First EMA value is the first price
  ema[0] = prices[0];
  
  for (let i = 1; i < prices.length; i++) {
    ema[i] = prices[i] * k + ema[i - 1] * (1 - k);
  }
  
  return ema;
}

/**
 * Relative Strength Index (RSI)
 * @param {Array} prices - Array of closing prices
 * @param {number} period - Period for RSI calculation (default 14)
 * @returns {Array} RSI values (0-100)
 */
export function calculateRSI(prices, period = 14) {
  const rsi = [];
  const gains = [];
  const losses = [];
  
  // Calculate price changes
  for (let i = 1; i < prices.length; i++) {
    const change = prices[i] - prices[i - 1];
    gains.push(change > 0 ? change : 0);
    losses.push(change < 0 ? Math.abs(change) : 0);
  }
  
  // Calculate RSI
  for (let i = 0; i < gains.length; i++) {
    if (i < period - 1) {
      rsi.push(null);
    } else {
      const avgGain = gains.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0) / period;
      const avgLoss = losses.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0) / period;
      
      if (avgLoss === 0) {
        rsi.push(100);
      } else {
        const rs = avgGain / avgLoss;
        rsi.push(100 - (100 / (1 + rs)));
      }
    }
  }
  
  return [null, ...rsi]; // Add null for first price (no change)
}

/**
 * MACD (Moving Average Convergence Divergence)
 * @param {Array} prices - Array of closing prices
 * @param {number} fastPeriod - Fast EMA period (default 12)
 * @param {number} slowPeriod - Slow EMA period (default 26)
 * @param {number} signalPeriod - Signal line EMA period (default 9)
 * @returns {Object} {macd, signal, histogram}
 */
export function calculateMACD(prices, fastPeriod = 12, slowPeriod = 26, signalPeriod = 9) {
  const fastEMA = calculateEMA(prices, fastPeriod);
  const slowEMA = calculateEMA(prices, slowPeriod);
  
  // MACD line = Fast EMA - Slow EMA
  const macd = fastEMA.map((fast, i) => fast - slowEMA[i]);
  
  // Signal line = EMA of MACD
  const signal = calculateEMA(macd, signalPeriod);
  
  // Histogram = MACD - Signal
  const histogram = macd.map((macdVal, i) => macdVal - signal[i]);
  
  return { macd, signal, histogram };
}

/**
 * Bollinger Bands
 * @param {Array} prices - Array of closing prices
 * @param {number} period - Period for calculation (default 20)
 * @param {number} stdDev - Standard deviation multiplier (default 2)
 * @returns {Object} {upper, middle, lower}
 */
export function calculateBollingerBands(prices, period = 20, stdDev = 2) {
  const sma = calculateSMA(prices, period);
  const upper = [];
  const lower = [];
  
  for (let i = 0; i < prices.length; i++) {
    if (i < period - 1) {
      upper.push(null);
      lower.push(null);
    } else {
      const slice = prices.slice(i - period + 1, i + 1);
      const mean = sma[i];
      const variance = slice.reduce((sum, price) => sum + Math.pow(price - mean, 2), 0) / period;
      const standardDeviation = Math.sqrt(variance);
      
      upper.push(mean + (standardDeviation * stdDev));
      lower.push(mean - (standardDeviation * stdDev));
    }
  }
  
  return {
    upper,
    middle: sma,
    lower
  };
}

/**
 * Stochastic Oscillator
 * @param {Array} highs - Array of high prices
 * @param {Array} lows - Array of low prices
 * @param {Array} closes - Array of closing prices
 * @param {number} kPeriod - %K period (default 14)
 * @param {number} dPeriod - %D period (default 3)
 * @returns {Object} {k, d}
 */
export function calculateStochastic(highs, lows, closes, kPeriod = 14, dPeriod = 3) {
  const k = [];
  
  for (let i = 0; i < closes.length; i++) {
    if (i < kPeriod - 1) {
      k.push(null);
    } else {
      const highestHigh = Math.max(...highs.slice(i - kPeriod + 1, i + 1));
      const lowestLow = Math.min(...lows.slice(i - kPeriod + 1, i + 1));
      const currentClose = closes[i];
      
      if (highestHigh === lowestLow) {
        k.push(50); // Avoid division by zero
      } else {
        k.push(((currentClose - lowestLow) / (highestHigh - lowestLow)) * 100);
      }
    }
  }
  
  // %D is SMA of %K
  const d = calculateSMA(k.filter(val => val !== null), dPeriod);
  
  // Pad %D with nulls to match length
  const paddedD = new Array(k.length - d.length).fill(null).concat(d);
  
  return { k, d: paddedD };
}

/**
 * Convert indicator data to Lightweight Charts format
 * @param {Array} timestamps - Array of timestamps
 * @param {Array} values - Array of indicator values
 * @returns {Array} Formatted data for Lightweight Charts
 */
export function formatIndicatorData(timestamps, values) {
  return timestamps.map((time, i) => ({
    time: time,
    value: values[i]
  })).filter(item => item.value !== null && item.value !== undefined);
}

/**
 * Convert OHLC data to price arrays for indicator calculations
 * @param {Array} candles - Array of OHLCV candles
 * @returns {Object} {opens, highs, lows, closes, volumes, timestamps}
 */
export function extractPriceArrays(candles) {
  return {
    opens: candles.map(c => c.open),
    highs: candles.map(c => c.high),
    lows: candles.map(c => c.low),
    closes: candles.map(c => c.close),
    volumes: candles.map(c => c.volume || 0),
    timestamps: candles.map(c => c.time)
  };
}
