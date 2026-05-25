// Test script to verify Dhan API integration
import axios from "axios";
import "dotenv/config";

console.log("🧪 Testing Dhan API Integration...\n");

// Check environment variables
console.log("📋 Environment Check:");
console.log(`✅ DHAN_ACCESS_TOKEN: ${process.env.DHAN_ACCESS_TOKEN ? "✓ Set" : "❌ Missing"}`);
console.log(`✅ DHAN_CLIENT_ID: ${process.env.DHAN_CLIENT_ID ? "✓ Set" : "❌ Missing"}`);
console.log(`✅ DHAN_WS_TOKEN: ${process.env.DHAN_WS_TOKEN ? "✓ Set" : "❌ Missing"}`);
console.log(`✅ DHAN_WS_CLIENT_ID: ${process.env.DHAN_WS_CLIENT_ID ? "✓ Set" : "❌ Missing"}\n`);

if (!process.env.DHAN_ACCESS_TOKEN || !process.env.DHAN_CLIENT_ID) {
  console.error("❌ Missing required Dhan API credentials!");
  console.log("Please ensure your .env file contains:");
  console.log("DHAN_ACCESS_TOKEN=your_access_token");
  console.log("DHAN_CLIENT_ID=your_client_id");
  process.exit(1);
}

// Test Historical API
async function testHistoricalAPI() {
  console.log("📈 Testing Historical API...");
  
  try {
    const response = await axios.post("https://api.dhan.co/v2/charts/historical", {
      securityId: "13",
      exchangeSegment: "IDX_I",
      instrument: "INDEX",
      expiryCode: -2147483648,
      oi: false,
      fromDate: "2025-01-10",
      toDate: "2025-01-14"
    }, {
      headers: {
        "Content-Type": "application/json",
        "access-token": process.env.DHAN_ACCESS_TOKEN,
        "client-id": process.env.DHAN_CLIENT_ID
      },
      timeout: 10000
    });

    console.log(`✅ Historical API Success!`);
    console.log(`📊 Data points received: ${response.data.timestamp?.length || 0}`);
    
    if (response.data.timestamp && response.data.timestamp.length > 0) {
      console.log(`📅 Date range: ${new Date(response.data.timestamp[0] * 1000).toISOString().split('T')[0]} to ${new Date(response.data.timestamp[response.data.timestamp.length - 1] * 1000).toISOString().split('T')[0]}`);
      console.log(`💰 Price range: ${Math.min(...response.data.low).toFixed(2)} - ${Math.max(...response.data.high).toFixed(2)}`);
    }
    
    return true;
  } catch (error) {
    console.error(`❌ Historical API Failed:`, error.response?.data || error.message);
    return false;
  }
}

// Test Intraday API
async function testIntradayAPI() {
  console.log("\n📊 Testing Intraday API...");
  
  try {
    const today = new Date();
    const yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1000);
    
    const response = await axios.post("https://api.dhan.co/v2/charts/intraday", {
      securityId: "13",
      exchangeSegment: "IDX_I",
      instrument: "INDEX",
      interval: "60", // 1 hour
      oi: false,
      fromDate: yesterday.toISOString().split('T')[0],
      toDate: today.toISOString().split('T')[0]
    }, {
      headers: {
        "Content-Type": "application/json",
        "access-token": process.env.DHAN_ACCESS_TOKEN,
        "client-id": process.env.DHAN_CLIENT_ID
      },
      timeout: 10000
    });

    console.log(`✅ Intraday API Success!`);
    console.log(`📊 Data points received: ${response.data.timestamp?.length || 0}`);
    
    if (response.data.timestamp && response.data.timestamp.length > 0) {
      console.log(`📅 Time range: ${new Date(response.data.timestamp[0] * 1000).toLocaleString()} to ${new Date(response.data.timestamp[response.data.timestamp.length - 1] * 1000).toLocaleString()}`);
      console.log(`💰 Price range: ${Math.min(...response.data.low).toFixed(2)} - ${Math.max(...response.data.high).toFixed(2)}`);
    }
    
    return true;
  } catch (error) {
    console.error(`❌ Intraday API Failed:`, error.response?.data || error.message);
    return false;
  }
}

// Run tests
async function runTests() {
  const historicalSuccess = await testHistoricalAPI();
  const intradaySuccess = await testIntradayAPI();
  
  console.log("\n🎯 Test Results:");
  console.log(`📈 Historical API: ${historicalSuccess ? "✅ PASS" : "❌ FAIL"}`);
  console.log(`📊 Intraday API: ${intradaySuccess ? "✅ PASS" : "❌ FAIL"}`);
  
  if (historicalSuccess && intradaySuccess) {
    console.log("\n🎉 All tests passed! Dhan API integration is working correctly.");
    console.log("You can now start the backend server with: node quick-start.js");
  } else {
    console.log("\n⚠️  Some tests failed. Please check your Dhan API credentials and try again.");
  }
}

runTests().catch(console.error);
