import axios from "axios";

export async function fetchIntraday({ accessToken, clientId, body }) {
  const url = "https://api.dhan.co/v2/charts/intraday";

  console.log(`🔄 Calling Dhan Intraday API for ${body.securityId}...`);

  const res = await axios.post(url, body, {
    headers: {
      "Content-Type": "application/json",
      "access-token": accessToken,
      "client-id": clientId
    },
    timeout: 15000 // 15 second timeout
  });

  // Validate response data
  if (!res.data || !res.data.timestamp) {
    throw new Error("Invalid response format from Dhan Intraday API");
  }

  console.log(`✅ Dhan Intraday API success: ${res.data.timestamp.length} data points`);
  return res.data;
}

export async function fetchHistorical({ accessToken, clientId, body }) {
  const url = "https://api.dhan.co/v2/charts/historical";

  console.log(`🔄 Calling Dhan Historical API for ${body.securityId}...`);

  const res = await axios.post(url, body, {
    headers: {
      "Content-Type": "application/json",
      "access-token": accessToken,
      "client-id": clientId
    },
    timeout: 15000 // 15 second timeout
  });

  // Validate response data
  if (!res.data || !res.data.timestamp) {
    throw new Error("Invalid response format from Dhan Historical API");
  }

  console.log(`✅ Dhan Historical API success: ${res.data.timestamp.length} data points`);
  return res.data;
}
