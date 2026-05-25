import WebSocket from "ws";

/**
 * Connects to Dhan V2 market feed.
 * You likely need to send a SUBSCRIBE message after open.
 * Adapt `buildSubscribeMessage` to match exactly what Dhan expects
 * (e.g., instrument tokens / securityIds / exchange).
 */
export function connectDhanWS({ url, onTick, onOpenExtraSubscribe }) {
  const ws = new WebSocket(url);

  ws.on("open", () => {
    console.log("📡 Dhan WS connected");
    if (onOpenExtraSubscribe) {
      const msg = onOpenExtraSubscribe();
      if (msg) ws.send(JSON.stringify(msg));
    }
  });

  ws.on("message", (raw) => {
    try {
      const data = JSON.parse(raw.toString());

      // TODO: adapt this mapping to Dhan's real tick schema.
      // Expect fields like: { securityId, ltp, ts } or similar.
      // Provide a normalized tick:
      // onTick({ symbol: data.securityId, price: data.ltp, tsSec: data.ts, volume: data.volume })

      if (Array.isArray(data?.data)) {
        for (const t of data.data) {
          if (t.securityId && t.ltp && t.ts) {
            onTick({
              symbol: String(t.securityId),
              price: Number(t.ltp),
              tsSec: Math.floor(Number(t.ts) / 1000) // if ms → sec
            });
          }
        }
      } else if (data?.securityId && data?.ltp && data?.ts) {
        onTick({
          symbol: String(data.securityId),
          price: Number(data.ltp),
          tsSec: Math.floor(Number(data.ts) / 1000)
        });
      }
    } catch (e) {
      // in case message isn’t JSON, ignore
    }
  });

  ws.on("close", (c) => console.log("🔌 Dhan WS closed:", c));
  ws.on("error", (e) => console.error("❌ Dhan WS error:", e));

  return ws;
}
