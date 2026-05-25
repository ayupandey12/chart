# Yahoo Finance API Integration

This project uses Yahoo Finance's chart endpoint through the backend, then returns the same candle shape the frontend already consumes:

```json
{
  "timestamp": [],
  "open": [],
  "high": [],
  "low": [],
  "close": [],
  "volume": [],
  "meta": {}
}
```

## Symbol

The default symbol is NIFTY 50 on Yahoo Finance:

```env
YAHOO_SYMBOL=^NSEI
```

The backend also maps the old NIFTY security id `13` to `^NSEI` so older frontend payloads do not break.

## Endpoints

- `POST /api/intraday`
- `POST /api/historical`
- `GET /api/quote`
- `GET /api/test-yahoo`

## Intraday Limits

Yahoo Finance limits free intraday lookback by interval. The backend handles this by clamping or chunking requests:

- `1m`: last 30 days, fetched in 7-day chunks
- `5m`, `15m`, `25m`: last 60 days
- `60m`: up to 730 days

Yahoo does not provide native `25m` candles, so the backend fetches `5m` candles and aggregates them to `25m`.

## Run

```bash
cd backend
npm start
```

```bash
cd frontend
npm run dev
```

## Test

```bash
cd backend
npm run test-yahoo
```
