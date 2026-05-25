import React, { useEffect, useRef } from "react";
import { createChart } from "lightweight-charts";
import DrawingTools from "./DrawingTools.jsx";

export default function Chart({
  data = [],
  height = "100vh",
  theme = "dark",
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
  const chartRef = useRef(null);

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
        secondsVisible: false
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
    let volumeSeriesRef = null;
    if (showVolume && onVolumeSeriesReady) {
      volumeSeriesRef = chart.addHistogramSeries({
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
      onVolumeSeriesReady(volumeSeriesRef);
    }

    // Restore data immediately after creating the chart
    if (data && data.length > 0) {
      console.log(`📊 Restoring ${data.length} candles to new chart`);

      // Add candlestick data only if not volume-only mode
      if (series && !volumeOnly) {
        series.setData(data);
      }

      // Add volume data if volume series exists
      if (volumeSeriesRef && data[0].volume !== undefined) {
        const volumeData = data.map(candle => ({
          time: candle.time,
          value: candle.volume || 0,
          color: candle.close >= candle.open ? themeConfig.upColor : themeConfig.downColor
        }));
        volumeSeriesRef.setData(volumeData);
        console.log(`📊 Added volume data: ${volumeData.length} bars (${volumeOnly ? 'volume-only' : 'with candles'})`);
      }
    }

    // Note: Removed automatic scroll detection - using manual button only

    return () => {
      resizeObserver.disconnect();
      chart.remove();
    };
  }, [height, showVolume, volumeOnly]); // Add volume dependencies to recreate chart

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
    if (!seriesRef.current || !data) return;

    console.log("📊 Chart updating with data points:", data.length);

    const formattedData = (data || []).map((c: any) => ({
      time: Number(c.time), // seconds
      open: Number(c.open),
      high: Number(c.high),
      low: Number(c.low),
      close: Number(c.close)
    }));

    // Sort data by time to ensure proper order
    formattedData.sort((a, b) => a.time - b.time);

    // Store current zoom and scroll position before updating data
    const timeScale = chartRef.current?.timeScale();
    const visibleRange = timeScale?.getVisibleRange();

    seriesRef.current.setData(formattedData);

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
    } else if (!isLiveUpdate && !isLoadingPrevious && (!visibleRange || !chartRef.current)) {
      // Initial load - auto-fit and scroll to latest
      setTimeout(() => {
        chartRef.current?.timeScale().fitContent();
        chartRef.current?.timeScale().scrollToRealTime();
      }, 100);
      console.log(`📊 Initial load: Auto-fitted chart to show all data`);
    }

  }, [data]);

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
