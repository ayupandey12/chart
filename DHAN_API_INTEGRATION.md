# 📊 Dhan API Integration Guide

## 🎯 **API Endpoints & Timeframe Mapping**

### **New Realistic Timeframe System**
Based on actual trading platform patterns:

| Timeframe (UI) | Interval Size | API Endpoint | Date Range | Description |
|----------------|---------------|--------------|------------|-------------|
| 1 Day          | 1 minute     | `/charts/intraday` | Today - 1 day | 1-minute candles |
| 5 Days         | 5 minutes    | `/charts/intraday` | Today - 5 days | 5-minute candles |
| 3 Months       | 60 minutes   | `/charts/intraday` | Today - 3 months | 1-hour candles |
| 6 Months       | 120 minutes  | `/charts/intraday` | Today - 6 months | 2-hour candles |
| 1 Year         | Daily        | `/charts/historical` | Today - 1 year | Daily candles |
| 5 Years        | Weekly       | `/charts/historical` | Today - 5 years | Weekly candles |

**Request Body Example:**
```json
{
  "securityId": "13",
  "exchangeSegment": "IDX_I", 
  "instrument": "INDEX",
  "interval": "60",
  "oi": false,
  "fromDate": "2025-08-08",
  "toDate": "2025-08-10"
}
```

### **Historical Charts** (`/charts/historical`)
Used for daily/weekly/monthly/yearly timeframes:

| Timeframe | Date Range | Description |
|-----------|------------|-------------|
| 1d        | 1 day back | Daily candles |
| 1w        | 7 days back | Daily candles (1 week) |
| 1mo       | 30 days back | Daily candles (1 month) |
| 1y        | 1 year back | Daily candles (1 year) |
| 5y        | 5 years back | Daily candles (5 years) |

**Request Body Example:**
```json
{
  "securityId": "13",
  "exchangeSegment": "IDX_I",
  "instrument": "INDEX", 
  "expiryCode": -2147483648,
  "oi": false,
  "fromDate": "2019-08-08",
  "toDate": "2025-08-12"
}
```

## 📈 **API Response Format**

Both endpoints return the same structure:

```json
{
  "open": [23000.50, 23010.25, ...],
  "high": [23050.75, 23045.80, ...],
  "low": [22980.25, 22995.60, ...],
  "close": [23025.30, 23035.45, ...],
  "volume": [125000, 98000, ...],
  "timestamp": [1705234560, 1705234620, ...]
}
```

**Key Points:**
- `timestamp` is in UNIX epoch seconds
- Sometimes in scientific notation (e.g., `1.7546247E9`)
- Arrays are parallel - `open[0]`, `high[0]`, `low[0]`, `close[0]`, `timestamp[0]` represent one candle

## 🔧 **Implementation Details**

### **Dynamic Date Calculation** (`App.tsx`)
```javascript
// Utility function to format date as YYYY-MM-DD
function formatDate(date: Date): string {
  return date.toISOString().split("T")[0];
}

// Dynamic timeframe configuration
function getTimeframeConfig(timeframe: string) {
  const today = new Date();
  let fromDate = new Date(today);

  switch (timeframe) {
    case "1m": // 1 day in 1-minute candles
      fromDate.setDate(today.getDate() - 1);
      return {
        interval: "1",
        fromDate: formatDate(fromDate),
        toDate: formatDate(today),
        endpoint: "intraday"
      };

    case "5d": // 5 days in 5-minute candles
      fromDate.setDate(today.getDate() - 5);
      return {
        interval: "5",
        fromDate: formatDate(fromDate),
        toDate: formatDate(today),
        endpoint: "intraday"
      };

    case "3m": // 3 months in 60-minute candles
      fromDate.setMonth(today.getMonth() - 3);
      return {
        interval: "60",
        fromDate: formatDate(fromDate),
        toDate: formatDate(today),
        endpoint: "intraday"
      };

    case "1y": // 1 year in daily candles
      fromDate.setFullYear(today.getFullYear() - 1);
      return {
        interval: "1d",
        fromDate: formatDate(fromDate),
        toDate: formatDate(today),
        endpoint: "historical"
      };
  }
}

// Usage in data loading
const config = getTimeframeConfig(tf);
if (config.endpoint === "intraday") {
  const body = {
    securityId: symbol,
    exchangeSegment: "IDX_I",
    instrument: "INDEX",
    interval: config.interval, // "1", "5", "60", "120"
    oi: false,
    fromDate: config.fromDate,
    toDate: config.toDate
  };
  const { data } = await axios.post(`${BACKEND}/api/intraday`, body);
} else {
  const body = {
    securityId: symbol,
    exchangeSegment: "IDX_I",
    instrument: "INDEX",
    expiryCode: -2147483648,
    oi: false,
    fromDate: config.fromDate,
    toDate: config.toDate
  };
  const { data } = await axios.post(`${BACKEND}/api/historical`, body);
}
```

### **Backend Proxy** (`quick-start.js`)
```javascript
// Proxy to actual Dhan API
app.post("/api/intraday", async (req, res) => {
  try {
    const response = await axios.post("https://api.dhan.co/v2/charts/intraday", req.body, {
      headers: {
        "Content-Type": "application/json",
        "access-token": process.env.DHAN_ACCESS_TOKEN,
        "client-id": process.env.DHAN_CLIENT_ID
      }
    });
    res.json(response.data);
  } catch (error) {
    res.status(500).json({ error: "Intraday fetch failed" });
  }
});
```

## 🎨 **Chart Integration**

### **Data Processing**
```javascript
// Convert Dhan API response to lightweight-charts format
const candles = (data.timestamp || []).map((t, i) => ({
  time: Math.floor(Number(t)), // Handle scientific notation
  open: Number(data.open[i]),
  high: Number(data.high[i]), 
  low: Number(data.low[i]),
  close: Number(data.close[i])
}));
```

### **Chart Configuration**
```javascript
const series = chart.addCandlestickSeries({
  upColor: "#26a69a",      // Green for bullish candles
  downColor: "#ef5350",    // Red for bearish candles
  borderVisible: true,
  wickUpColor: "#26a69a",
  wickDownColor: "#ef5350",
  priceFormat: {
    type: "price",
    precision: 2,
    minMove: 0.01,
  }
});
```

## 🔗 **Option Chain Integration**

For option strike charts:
1. Use `/optionchain` API to get strike data
2. Extract `securityId` for specific CE/PE contracts
3. Use that `securityId` in `/charts/intraday` or `/charts/historical`
4. Create multiple Chart components for different strikes

## 🚀 **Current Status**

✅ **Implemented:**
- Full-screen chart with professional styling
- Proper API endpoint routing (intraday vs historical)
- Correct request body formatting
- Real-time WebSocket updates
- Multiple timeframe support
- Thick, visible candlesticks

🔄 **Next Steps:**
1. Replace mock data with actual Dhan API calls
2. Add proper error handling for API failures
3. Implement option chain strike charts
4. Add volume indicators
5. Add technical indicators (SMA, EMA, etc.)

## 📝 **Environment Setup**

Required environment variables in `backend/.env`:
```
DHAN_ACCESS_TOKEN=your_access_token
DHAN_CLIENT_ID=your_client_id
DHAN_WS_TOKEN=your_ws_token
DHAN_WS_CLIENT_ID=your_ws_client_id
```
