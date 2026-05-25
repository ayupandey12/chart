import React, { useEffect, useRef } from "react";
import { createChart } from "lightweight-charts";
import DrawingTools from "./DrawingTools.jsx";

export default function Chart({
  data = [],
  height = "100vh",
  theme = "dark",
  timeframe = "5m",
  isDrawingEnabled = false,
  drawingTool = "trendline",
  onDrawingComplete,
  onChartReady,
  showVolume = false,
  volumeOnly = false,
  onVolumeSeriesReady,
  isLiveUpdate = false,
  isLoadingPrevious = false
}: {
  data?: any[],
  height?: string,
  theme?: "dark" | "light",
  timeframe?: string,
  isDrawingEnabled?: boolean,
  drawingTool?: string,
  onDrawingComplete?: (drawing: any) => void,
  onChartReady?: (chart: any) => void,
  showVolume?: boolean,
  volumeOnly?: boolean,
  onVolumeSeriesReady?: (series: any) => void,
  isLiveUpdate?: boolean,
  isLoadingPrevious?: boolean
}) {
  const ref = useRef(null);
  const seriesRef = useRef(null);
  const volumeSeriesRef = useRef(null);
  const chartRef = useRef(null);
  const initialViewAppliedRef = useRef(false);

  const getBarSpacing = (currentTimeframe: string) => {
    switch (currentTimeframe) {
      case "1m":
        return 24;
      case "5m":
        return 10;
      case "15m":
      case "25m":
        return 9;
      case "60m":
        return 8;
      default:
        return 7;
    }
  };

  const getInitialVisibleBars = (currentTimeframe: string) => {
    switch (currentTimeframe) {
      case "1m":
        return 40;
      case "5m":
        return 130;
      case "15m":
      case "25m":
        return 150;
      case "60m":
        return 180;
      default:
        return 220;
    }
  };

  const applyReadableLatestView = (timeScale: any, chartData: any[]) => {
    if (!timeScale || !Array.isArray(chartData) || chartData.length === 0) return;

    const validData = chartData.filter((candle) => Number.isFinite(Number(candle?.time)));
    if (validData.length === 0) return;

    const spacing = getBarSpacing(timeframe);
    const viewportWidth = ref.current?.clientWidth || 900;
    const visibleBarsByWidth = Math.max(20, Math.floor(viewportWidth / spacing));
    const visibleBars = Math.min(getInitialVisibleBars(timeframe), visibleBarsByWidth, validData.length);
    const lastIndex = validData.length - 1;
    const firstIndex = Math.max(0, lastIndex - visibleBars + 1);
    const from = Number(validData[firstIndex]?.time);
    const to = Number(validData[lastIndex]?.time);

    timeScale.applyOptions({
      barSpacing: spacing,
      minBarSpacing: timeframe === "1m" ? 10 : 4,
      rightOffset: 8
    });

    if (Number.isFinite(from) && Number.isFinite(to) && firstIndex > 0) {
      timeScale.setVisibleRange({ from, to });
      if (timeframe !== "1m") {
        timeScale.scrollToRealTime();
      }
    } else {
      timeScale.fitContent();
    }
  };

  useEffect(() => {
    initialViewAppliedRef.current = false;
  }, [timeframe, volumeOnly]);

  useEffect(() => {
    if (!ref.current) return;

    // Get the actual container height
    const container = ref.current;
    const containerRect = container.getBoundingClientRect();
    const actualHeight = containerRect.height || container.clientHeight || window.innerHeight;

    console.log(`📊 Chart container height: ${actualHeight}px`);

    // Theme configurations
    const themeConfig = theme === "dark" ? {
      background: "#0b0e11",
      textColor: "#d1d4dc",
      gridColor: "rgba(255, 255, 255, 0.05)",
      crosshairColor: "rgba(255, 255, 255, 0.3)",
      upColor: "#26a69a",
      downColor: "#ef5350",
      wickUpColor: "#26a69a",
      wickDownColor: "#ef5350"
    } : {
      background: "#ffffff",
      textColor: "#333333",
      gridColor: "rgba(0, 0, 0, 0.1)",
      crosshairColor: "rgba(0, 0, 0, 0.3)",
      upColor: "#26a69a",
      downColor: "#ef5350",
      wickUpColor: "#26a69a",
      wickDownColor: "#ef5350"
    };

    const chart = createChart(ref.current, {
      width: container.clientWidth,
      height: actualHeight,
      layout: {
        background: { type: "solid", color: themeConfig.background },
        textColor: themeConfig.textColor,
        fontSize: 12
      },
      grid: {
        vertLines: {
          visible: true,
          color: themeConfig.gridColor
        },
        horzLines: {
          visible: true,
          color: themeConfig.gridColor
        }
      },
      rightPriceScale: {
        borderVisible: false,
        scaleMargins: {
          top: 0.1,
          bottom: 0.1,
        }
      },
      timeScale: {
        borderVisible: false,
        timeVisible: true,
        secondsVisible: false,
        barSpacing: getBarSpacing(timeframe),
        minBarSpacing: 4,
        rightOffset: 8
      },
      crosshair: {
        mode: 1, // Normal crosshair mode
        vertLine: {
          color: themeConfig.crosshairColor,
          width: 1,
          style: 2, // Dashed line
        },
        horzLine: {
          color: themeConfig.crosshairColor,
          width: 1,
          style: 2, // Dashed line
        },
      }
    });

    // Add resize observer to handle container size changes
    const resizeObserver = new ResizeObserver(entries => {
      for (let entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 0 && height > 0) {
          chart.applyOptions({
            width: Math.floor(width),
            height: Math.floor(height)
          });
          console.log(`📊 Chart resized to: ${Math.floor(width)}x${Math.floor(height)}`);
        }
      }
    });

    resizeObserver.observe(container);

    // Only add candlestick series if not in volume-only mode
    let series = null;
    if (!volumeOnly) {
      series = chart.addCandlestickSeries({
        upColor: themeConfig.upColor,
        downColor: themeConfig.downColor,
        borderVisible: true,
        wickUpColor: themeConfig.wickUpColor,
        wickDownColor: themeConfig.wickDownColor,
        borderUpColor: themeConfig.upColor,
        borderDownColor: themeConfig.downColor,
        priceFormat: {
          type: "price",
          precision: 2,
          minMove: 0.01,
        }
      });
    }
    seriesRef.current = series;
    chartRef.current = chart;

    // Notify parent component that chart is ready
    if (onChartReady) {
      onChartReady(chart);
    }

    // Create volume series if needed
    volumeSeriesRef.current = null;
    if (showVolume && onVolumeSeriesReady) {
      volumeSeriesRef.current = chart.addHistogramSeries({
        color: themeConfig.upColor,
        priceFormat: {
          type: 'volume',
        },
        priceScaleId: volumeOnly ? 'right' : '', // Use main scale if volume-only
        scaleMargins: volumeOnly ? {
          top: 0.1, // Volume takes full chart when volume-only
          bottom: 0.1,
        } : {
          top: 0.7, // Volume takes bottom 30% when with candles
          bottom: 0,
        },
      });
      onVolumeSeriesReady(volumeSeriesRef.current);
    }

    // Restore data immediately after creating the chart
    if (data && data.length > 0) {
      console.log(`📊 Restoring ${data.length} candles to new chart`);

      // Add candlestick data only if not volume-only mode
      if (series && !volumeOnly) {
        series.setData(data);
      }

      // Add volume data if volume series exists
      if (volumeSeriesRef.current && data[0].volume !== undefined) {
        const volumeData = data.map(candle => ({
          time: candle.time,
          value: candle.volume || 0,
          color: candle.close >= candle.open ? themeConfig.upColor : themeConfig.downColor
        }));
        volumeSeriesRef.current.setData(volumeData);
        console.log(`📊 Added volume data: ${volumeData.length} bars (${volumeOnly ? 'volume-only' : 'with candles'})`);
      }
      setTimeout(() => {
        applyReadableLatestView(chart.timeScale(), data);
        initialViewAppliedRef.current = true;
      }, 100);
    }

    // Note: Removed automatic scroll detection - using manual button only

    return () => {
      resizeObserver.disconnect();
      volumeSeriesRef.current = null;
      chart.remove();
    };
  }, [height, showVolume, volumeOnly, timeframe]); // Add volume dependencies to recreate chart

  // Separate effect for theme changes - update existing chart instead of recreating
  useEffect(() => {
    if (!chartRef.current || !seriesRef.current) return;

    const themeConfig = theme === "dark" ? {
      background: "#0b0e11",
      textColor: "#d1d4dc",
      gridColor: "rgba(255, 255, 255, 0.05)",
      crosshairColor: "rgba(255, 255, 255, 0.3)",
      upColor: "#26a69a",
      downColor: "#ef5350",
      wickUpColor: "#26a69a",
      wickDownColor: "#ef5350"
    } : {
      background: "#ffffff",
      textColor: "#333333",
      gridColor: "rgba(0, 0, 0, 0.1)",
      crosshairColor: "rgba(0, 0, 0, 0.3)",
      upColor: "#26a69a",
      downColor: "#ef5350",
      wickUpColor: "#26a69a",
      wickDownColor: "#ef5350"
    };

    console.log(`🎨 Updating chart theme to ${theme}`);

    // Update chart layout options
    chartRef.current.applyOptions({
      layout: {
        background: { type: "solid", color: themeConfig.background },
        textColor: themeConfig.textColor,
        fontSize: 12
      },
      grid: {
        vertLines: {
          visible: true,
          color: themeConfig.gridColor
        },
        horzLines: {
          visible: true,
          color: themeConfig.gridColor
        }
      },
      crosshair: {
        mode: 1,
        vertLine: {
          color: themeConfig.crosshairColor,
          width: 1,
          style: 2,
        },
        horzLine: {
          color: themeConfig.crosshairColor,
          width: 1,
          style: 2,
        },
      }
    });

    // Update series colors
    seriesRef.current.applyOptions({
      upColor: themeConfig.upColor,
      downColor: themeConfig.downColor,
      wickUpColor: themeConfig.wickUpColor,
      wickDownColor: themeConfig.wickDownColor,
      borderUpColor: themeConfig.upColor,
      borderDownColor: themeConfig.downColor,
    });

  }, [theme]);

  useEffect(() => {
    if ((!seriesRef.current && !volumeSeriesRef.current) || !data) return;

    console.log("📊 Chart updating with data points:", data.length);

    const formattedData = (data || []).map((c: any) => ({
      time: Number(c.time), // seconds
      open: Number(c.open),
      high: Number(c.high),
      low: Number(c.low),
      close: Number(c.close),
      volume: Number(c.volume || 0)
    }));

    // Sort data by time to ensure proper order
    formattedData.sort((a, b) => a.time - b.time);
    if (formattedData.length === 0) {
      seriesRef.current?.setData([]);
      volumeSeriesRef.current?.setData([]);
      initialViewAppliedRef.current = false;
      return;
    }

    // Store current zoom and scroll position before updating data
    const timeScale = chartRef.current?.timeScale();
    const visibleRange = timeScale?.getVisibleRange();

    if (seriesRef.current) {
      seriesRef.current.setData(formattedData.map(({ time, open, high, low, close }) => ({
        time,
        open,
        high,
        low,
        close
      })));
    }

    if (volumeSeriesRef.current) {
      volumeSeriesRef.current.setData(formattedData.map((candle) => ({
        time: candle.time,
        value: candle.volume,
        color: candle.close >= candle.open ? "#26a69a" : "#ef5350"
      })));
    }

    // Handle different update scenarios
    if (isLoadingPrevious && timeScale && visibleRange) {
      // Loading previous data - preserve current view position
      setTimeout(() => {
        timeScale.setVisibleRange(visibleRange);
      }, 100);
      console.log(`📊 Load Previous: Preserved user's view position`);
    } else if (isLiveUpdate && timeScale && visibleRange) {
      // Live update - preserve user's current view
      setTimeout(() => {
        timeScale.setVisibleRange(visibleRange);
      }, 50);
      console.log(`📊 Live update: Preserved user's zoom and scroll position`);
    } else if (!isLiveUpdate && !isLoadingPrevious && !initialViewAppliedRef.current) {
      // Initial load - keep recent intraday candles readable instead of squeezing all history.
      setTimeout(() => {
        applyReadableLatestView(timeScale, formattedData);
        initialViewAppliedRef.current = true;
      }, 100);
      console.log(`📊 Initial load: Auto-fitted chart to show all data`);
    }

  }, [data, timeframe, isLiveUpdate, isLoadingPrevious]);

  return (
    <div style={{ position: "relative", width: "100%", height: "100%" }}>
      <div
        ref={ref}
        style={{
          width: "100%",
          height: "100%",
          position: "absolute",
          top: 0,
          left: 0,
          zIndex: 1
        }}
      />

      {/* Drawing Tools Overlay */}
      <DrawingTools
        chart={chartRef.current}
        isEnabled={isDrawingEnabled}
        tool={drawingTool}
        theme={theme}
        onDrawingComplete={onDrawingComplete}
      />
    </div>
  );
}
