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
 * Compact Indicators Dropdown for Top Panel
 */
export default function IndicatorsDropdown({
  chart,
  seriesData,
  theme = 'dark',
  isMobile = false,
  isTablet = false
}) {
  const [activeIndicators, setActiveIndicators] = useState({});
  const [indicatorSeries, setIndicatorSeries] = useState({});
  const [isOpen, setIsOpen] = useState(false);

  // Sensibull-style theme
  const themeStyles = theme === 'dark' ? {
    background: '#1a1a1a',
    textColor: '#ffffff',
    borderColor: '#333333',
    buttonBg: '#2a2a2a',
    buttonHover: '#3a3a3a',
    activeBg: '#0066cc',
    activeColor: '#ffffff',
    dropdownBg: '#1a1a1a'
  } : {
    background: '#ffffff',
    textColor: '#333333',
    borderColor: '#e0e0e0',
    buttonBg: '#f8f9fa',
    buttonHover: '#e9ecef',
    activeBg: '#0066cc',
    activeColor: '#ffffff',
    dropdownBg: '#ffffff'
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

  // Add indicator logic (same as IndicatorsPanel but simplified)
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
          
          const upperSeries = chart.addLineSeries({
            color: indicator.color,
            lineWidth: 1,
            title: 'BB Upper'
          });
          upperSeries.setData(formatIndicatorData(timestamps, bb.upper));
          
          const middleSeries = chart.addLineSeries({
            color: indicator.color,
            lineWidth: 2,
            title: 'BB Middle'
          });
          middleSeries.setData(formatIndicatorData(timestamps, bb.middle));
          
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

  // Remove indicator
  const removeIndicator = (indicatorId) => {
    const series = indicatorSeries[indicatorId];
    if (series && chart) {
      if (series.upper) {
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
    }
  };

  // Toggle indicator
  const toggleIndicator = (indicatorId) => {
    if (activeIndicators[indicatorId]) {
      removeIndicator(indicatorId);
    } else {
      addIndicator(indicatorId);
    }
    setIsOpen(false); // Close dropdown after selection
  };

  // Update indicators when data changes
  useEffect(() => {
    if (!chart || !seriesData) return;

    Object.keys(activeIndicators).forEach(indicatorId => {
      if (activeIndicators[indicatorId]) {
        removeIndicator(indicatorId);
        setTimeout(() => addIndicator(indicatorId), 100);
      }
    });
  }, [seriesData]);

  const activeCount = Object.values(activeIndicators).filter(Boolean).length;

  return (
    <div style={{ position: 'relative' }}>
      {/* Sensibull-style Indicators Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        style={{
          fontSize: isMobile ? '11px' : '13px',
          padding: isMobile ? '6px 8px' : '8px 12px',
          borderRadius: '4px',
          background: activeCount > 0 ? themeStyles.activeBg : themeStyles.buttonBg,
          color: activeCount > 0 ? themeStyles.activeColor : themeStyles.textColor,
          border: `1px solid ${themeStyles.borderColor}`,
          cursor: 'pointer',
          transition: 'all 0.15s ease',
          fontWeight: '400',
          fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
          display: 'flex',
          alignItems: 'center',
          gap: isMobile ? '4px' : '6px',
          minWidth: isMobile ? 'auto' : '120px',
          justifyContent: 'space-between'
        }}
        onMouseEnter={(e) => {
          if (activeCount === 0) {
            e.currentTarget.style.background = themeStyles.buttonHover;
          }
        }}
        onMouseLeave={(e) => {
          if (activeCount === 0) {
            e.currentTarget.style.background = themeStyles.buttonBg;
          }
        }}
      >
        <span style={{ display: 'flex', alignItems: 'center', gap: isMobile ? '2px' : '4px' }}>
          <span style={{ fontSize: isMobile ? '12px' : '14px' }}>📊</span>
          {!isMobile && <span>Indicators {activeCount > 0 && `(${activeCount})`}</span>}
          {isMobile && activeCount > 0 && <span style={{ fontSize: '10px' }}>({activeCount})</span>}
        </span>
        <span style={{ fontSize: isMobile ? '8px' : '10px', opacity: 0.7 }}>{isOpen ? '▲' : '▼'}</span>
      </button>

      {/* Sensibull-style Dropdown Menu */}
      {isOpen && (
        <div style={{
          position: 'absolute',
          top: '100%',
          left: isMobile ? '-10px' : 0,
          right: isMobile ? '-10px' : 'auto',
          marginTop: '2px',
          background: themeStyles.dropdownBg,
          border: `1px solid ${themeStyles.borderColor}`,
          borderRadius: '4px',
          minWidth: isMobile ? 'auto' : '240px',
          width: isMobile ? 'calc(100vw - 40px)' : 'auto',
          maxWidth: isMobile ? '300px' : 'none',
          maxHeight: isMobile ? '250px' : '320px',
          overflowY: 'auto',
          zIndex: 1000,
          boxShadow: theme === 'dark'
            ? '0 4px 20px rgba(0, 0, 0, 0.4)'
            : '0 4px 20px rgba(0, 0, 0, 0.15)',
          overflow: 'hidden'
        }}>
          {indicators.map(indicator => (
            <button
              key={indicator.id}
              onClick={() => toggleIndicator(indicator.id)}
              style={{
                width: '100%',
                padding: isMobile ? '8px 10px' : '10px 12px',
                background: activeIndicators[indicator.id]
                  ? themeStyles.activeBg
                  : 'transparent',
                color: activeIndicators[indicator.id]
                  ? themeStyles.activeColor
                  : themeStyles.textColor,
                border: 'none',
                fontSize: isMobile ? '11px' : '13px',
                fontWeight: '400',
                fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
                textAlign: 'left',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between'
              }}
              onMouseEnter={(e) => {
                if (!activeIndicators[indicator.id]) {
                  e.currentTarget.style.background = themeStyles.buttonHover;
                }
              }}
              onMouseLeave={(e) => {
                if (!activeIndicators[indicator.id]) {
                  e.currentTarget.style.background = 'transparent';
                }
              }}
            >
              <span>{indicator.name}</span>
              <span style={{
                width: '10px',
                height: '10px',
                borderRadius: '50%',
                background: indicator.color,
                opacity: activeIndicators[indicator.id] ? 1 : 0.4,
                border: activeIndicators[indicator.id] ? 'none' : `1px solid ${themeStyles.borderColor}`
              }}></span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
