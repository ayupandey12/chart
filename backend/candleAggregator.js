// Bins ticks into OHLCV candles per symbol+interval
export class CandleAggregator {
  constructor(io) {
    this.io = io;
    this.state = new Map(); // key: symbol|interval -> { open, high, low, close, volume, startTs }
  }

  _bucketStart(tsSec, intervalMin) {
    const sec = Math.floor(tsSec);
    const bucket = Math.floor(sec / (intervalMin * 60)) * (intervalMin * 60);
    return bucket; // epoch seconds bucket start
  }

  upsertTick({ symbol, price, volume = 0, tsSec, intervalMin }) {
    if (!symbol || !price || !tsSec || !intervalMin) return;
    const bucketStart = this._bucketStart(tsSec, intervalMin);
    const key = `${symbol}|${intervalMin}`;

    const cur = this.state.get(key);
    if (!cur || cur.startTs !== bucketStart) {
      // emit previous complete candle (if any)
      if (cur) {
        this.io.to(key).emit("candle", { ...cur, completed: true });
      }
      // start a new candle
      const fresh = {
        symbol,
        intervalMin,
        time: bucketStart,    // lightweight-charts expects seconds
        startTs: bucketStart,
        open: price,
        high: price,
        low: price,
        close: price,
        volume: volume || 0
      };
      this.state.set(key, fresh);
      this.io.to(key).emit("candle", { ...fresh, completed: false });
      return;
    }

    // update live candle
    cur.close = price;
    if (price > cur.high) cur.high = price;
    if (price < cur.low) cur.low = price;
    cur.volume += volume || 0;
    this.io.to(key).emit("candle", { ...cur, completed: false });
  }
}
