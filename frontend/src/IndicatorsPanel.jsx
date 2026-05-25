import React, { useState, useEffect } from 'react';
import { 
  calculateSMA, 
  calculateEMA, 
  calculateRSI, 
  calculateMACD, 
  calculateBollingerBands,
  calculateStochastic,
  formatIndicatorData,
  extractPriceArrays 
} from './indicators.js';

/**
 * Indicators Panel Component
 * Manages technical indicators and overlays them on the chart
 */
export default function IndicatorsPanel({ 
  chart, 
  seriesData, 
  theme = 'dark',
  onIndicatorChange 
}) {
  const [activeIndicators, setActiveIndicators] = useState({});
  const [indicatorSeries, setIndicatorSeries] = useState({});

  // Theme-based styles
  const themeStyles = theme === 'dark' ? {
    background: 'rgba(11, 14, 17, 0.95)',
    textColor: '#d1d4dc',
    borderColor: 'rgba(255, 255, 255, 0.1)',
    buttonBg: 'rgba(255, 255, 255, 0.05)',
    buttonHover: 'rgba(255, 255, 255, 0.1)'
  } : {
    background: 'rgba(255, 255, 255, 0.95)',
    textColor: '#333333',
    borderColor: 'rgba(0, 0, 0, 0.1)',
    buttonBg: 'rgba(0, 0, 0, 0.05)',
    buttonHover: 'rgba(0, 0, 0, 0.1)'
  };

  // Available indicators
  const indicators = [
    { id: 'sma20', name: 'SMA (20)', color: '#f59e0b', type: 'overlay' },
    { id: 'sma50', name: 'SMA (50)', color: '#ef4444', type: 'overlay' },
    { id: 'ema20', name: 'EMA (20)', color: '#3b82f6', type: 'overlay' },
    { id: 'ema50', name: 'EMA (50)', color: '#8b5cf6', type: 'overlay' },
    { id: 'bb', name: 'Bollinger Bands', color: '#06b6d4', type: 'overlay' },
    { id: 'rsi', name: 'RSI (14)', color: '#f97316', type: 'oscillator' },
    { id: 'macd', name: 'MACD', color: '#10b981', type: 'oscillator' },
    { id: 'stoch', name: 'Stochastic', color: '#ec4899', type: 'oscillator' }
  ];

  // Calculate and add indicator to chart
  const addIndicator = (indicatorId) => {
    if (!chart || !seriesData || seriesData.length === 0) return;

    const { opens, highs, lows, closes, timestamps } = extractPriceArrays(seriesData);
    const indicator = indicators.find(ind => ind.id === indicatorId);
    
    if (!indicator) return;

    let indicatorData = null;
    let series = null;

    try {
      switch (indicatorId) {
        case 'sma20':
          indicatorData = calculateSMA(closes, 20);
          series = chart.addLineSeries({
            color: indicator.color,
            lineWidth: 2,
            title: 'SMA (20)'
          });
          series.setData(formatIndicatorData(timestamps, indicatorData));
          break;

        case 'sma50':
          indicatorData = calculateSMA(closes, 50);
          series = chart.addLineSeries({
            color: indicator.color,
            lineWidth: 2,
            title: 'SMA (50)'
          });
          series.setData(formatIndicatorData(timestamps, indicatorData));
          break;

        case 'ema20':
          indicatorData = calculateEMA(closes, 20);
          series = chart.addLineSeries({
            color: indicator.color,
            lineWidth: 2,
            title: 'EMA (20)'
          });
          series.setData(formatIndicatorData(timestamps, indicatorData));
          break;

        case 'ema50':
          indicatorData = calculateEMA(closes, 50);
          series = chart.addLineSeries({
            color: indicator.color,
            lineWidth: 2,
            title: 'EMA (50)'
          });
          series.setData(formatIndicatorData(timestamps, indicatorData));
          break;

        case 'bb':
          const bb = calculateBollingerBands(closes, 20, 2);
          
          // Upper band
          const upperSeries = chart.addLineSeries({
            color: indicator.color,
            lineWidth: 1,
            title: 'BB Upper'
          });
          upperSeries.setData(formatIndicatorData(timestamps, bb.upper));
          
          // Middle band (SMA)
          const middleSeries = chart.addLineSeries({
            color: indicator.color,
            lineWidth: 2,
            title: 'BB Middle'
          });
          middleSeries.setData(formatIndicatorData(timestamps, bb.middle));
          
          // Lower band
          const lowerSeries = chart.addLineSeries({
            color: indicator.color,
            lineWidth: 1,
            title: 'BB Lower'
          });
          lowerSeries.setData(formatIndicatorData(timestamps, bb.lower));
          
          series = { upper: upperSeries, middle: middleSeries, lower: lowerSeries };
          break;

        case 'rsi':
          indicatorData = calculateRSI(closes, 14);
          // Scale RSI (0-100) to price range for overlay display
          const rsiPriceRange = Math.max(...closes) - Math.min(...closes);
          const rsiMinPrice = Math.min(...closes);
          const scaledRSI = indicatorData.map(rsi =>
            rsi !== null && !isNaN(rsi) ? rsiMinPrice + (rsi / 100) * rsiPriceRange * 0.3 : null
          );

          series = chart.addLineSeries({
            color: indicator.color,
            lineWidth: 2,
            title: 'RSI (scaled)'
          });
          series.setData(formatIndicatorData(timestamps, scaledRSI));
          break;

        case 'macd':
          const macd = calculateMACD(closes, 12, 26, 9);
          // Scale MACD to price range for overlay display
          const macdValues = macd.macd.filter(v => v !== null && !isNaN(v));
          if (macdValues.length > 0) {
            const macdMin = Math.min(...macdValues);
            const macdMax = Math.max(...macdValues);
            const macdRange = macdMax - macdMin;
            const priceRange = Math.max(...closes) - Math.min(...closes);
            const minPrice = Math.min(...closes);

            const scaledMACD = macd.macd.map(val =>
              val !== null && !isNaN(val) ? minPrice + ((val - macdMin) / macdRange) * priceRange * 0.2 : null
            );

            series = chart.addLineSeries({
              color: indicator.color,
              lineWidth: 2,
              title: 'MACD (scaled)'
            });
            series.setData(formatIndicatorData(timestamps, scaledMACD));
          }
          break;

        case 'stoch':
          const stoch = calculateStochastic(highs, lows, closes, 14, 3);
          // Scale Stochastic (0-100) to price range for overlay display
          const priceRange2 = Math.max(...closes) - Math.min(...closes);
          const minPrice2 = Math.min(...closes);
          const scaledStochK = stoch.k.map(k =>
            k !== null && !isNaN(k) ? minPrice2 + (k / 100) * priceRange2 * 0.25 : null
          );

          series = chart.addLineSeries({
            color: indicator.color,
            lineWidth: 2,
            title: 'Stochastic %K (scaled)'
          });
          series.setData(formatIndicatorData(timestamps, scaledStochK));
          break;
      }

      if (series) {
        setIndicatorSeries(prev => ({
          ...prev,
          [indicatorId]: series
        }));

        setActiveIndicators(prev => ({
          ...prev,
          [indicatorId]: true
        }));

        console.log(`✅ Added ${indicator.name} indicator`);
      }
    } catch (error) {
      console.error(`❌ Error adding ${indicator.name}:`, error);
    }
  };

  // Remove indicator from chart
  const removeIndicator = (indicatorId) => {
    const series = indicatorSeries[indicatorId];
    if (series && chart) {
      if (series.upper) {
        // Bollinger Bands - remove all three series
        chart.removeSeries(series.upper);
        chart.removeSeries(series.middle);
        chart.removeSeries(series.lower);
      } else {
        chart.removeSeries(series);
      }

      setIndicatorSeries(prev => {
        const newSeries = { ...prev };
        delete newSeries[indicatorId];
        return newSeries;
      });

      setActiveIndicators(prev => ({
        ...prev,
        [indicatorId]: false
      }));

      console.log(`🗑️ Removed ${indicatorId} indicator`);
    }
  };

  // Toggle indicator
  const toggleIndicator = (indicatorId) => {
    if (activeIndicators[indicatorId]) {
      removeIndicator(indicatorId);
    } else {
      addIndicator(indicatorId);
    }
  };

  // Update indicators when data changes
  useEffect(() => {
    if (!chart || !seriesData) return;

    // Re-add active indicators with new data
    Object.keys(activeIndicators).forEach(indicatorId => {
      if (activeIndicators[indicatorId]) {
        removeIndicator(indicatorId);
        setTimeout(() => addIndicator(indicatorId), 100);
      }
    });
  }, [seriesData]);

  return (
    <div style={{
      position: 'fixed',
      top: 16,
      right: 16,
      zIndex: 10,
      background: themeStyles.background,
      borderRadius: '8px',
      border: `1px solid ${themeStyles.borderColor}`,
      backdropFilter: 'blur(10px)',
      minWidth: '200px',
      maxHeight: '400px',
      overflowY: 'auto'
    }}>
      <div style={{
        padding: '12px 16px',
        borderBottom: `1px solid ${themeStyles.borderColor}`
      }}>
        <h4 style={{
          margin: 0,
          color: themeStyles.textColor,
          fontSize: '14px',
          fontWeight: '600'
        }}>
          📊 Indicators
        </h4>
      </div>

      <div style={{ padding: '8px' }}>
        {indicators.map(indicator => (
          <button
            key={indicator.id}
            onClick={() => toggleIndicator(indicator.id)}
            style={{
              width: '100%',
              padding: '8px 12px',
              margin: '2px 0',
              background: activeIndicators[indicator.id] 
                ? `${indicator.color}20` 
                : themeStyles.buttonBg,
              color: activeIndicators[indicator.id] 
                ? indicator.color 
                : themeStyles.textColor,
              border: `1px solid ${activeIndicators[indicator.id] 
                ? indicator.color 
                : themeStyles.borderColor}`,
              borderRadius: '4px',
              fontSize: '12px',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
              textAlign: 'left',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}
          >
            <span>{indicator.name}</span>
            <span style={{
              width: '12px',
              height: '12px',
              borderRadius: '50%',
              background: indicator.color,
              opacity: activeIndicators[indicator.id] ? 1 : 0.3
            }}></span>
          </button>
        ))}
      </div>
    </div>
  );
}
