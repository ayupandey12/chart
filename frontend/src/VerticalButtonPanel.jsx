import React from 'react';
import DrawingToolsButton from './DrawingToolsButton.jsx';
import IndicatorsDropdown from './IndicatorsDropdown.jsx';

/**
 * Vertical Button Panel - Left side of chart
 * Contains all chart tools in a vertical column
 */
export default function VerticalButtonPanel({
  // Drawing tools props
  onToolChange,
  onDrawingToggle,
  isDrawingEnabled,
  currentDrawingTool,
  onClearDrawings,
  
  // Indicators props
  chart,
  seriesData,
  
  // Volume props
  showVolume,
  onVolumeToggle,
  
  // Load previous chart props
  onLoadPrevious,
  isLoadingOlder,
  hasMoreData,
  timeframe,
  
  // Theme
  theme = 'light'
}) {
  // Sensibull-style theme
  const themeStyles = theme === 'dark' ? {
    background: '#1a1a1a',
    textColor: '#ffffff',
    borderColor: '#333333',
    buttonBg: '#2a2a2a',
    buttonHover: '#3a3a3a',
    activeBg: '#0066cc',
    activeColor: '#ffffff',
    panelBg: '#1a1a1a'
  } : {
    background: '#ffffff',
    textColor: '#333333',
    borderColor: '#e0e0e0',
    buttonBg: '#f8f9fa',
    buttonHover: '#e9ecef',
    activeBg: '#0066cc',
    activeColor: '#ffffff',
    panelBg: '#ffffff'
  };

  // Check if timeframe supports "Load Previous Chart"
  const timeframeConfig = {
    "1m": { endpoint: "intraday" },
    "5m": { endpoint: "intraday" },
    "15m": { endpoint: "intraday" },
    "25m": { endpoint: "intraday" },
    "60m": { endpoint: "intraday" },
    "1D": { endpoint: "historical" },
    "1W": { endpoint: "historical" },
    "1M": { endpoint: "historical" }
  };
  
  const isIntraday = timeframeConfig[timeframe]?.endpoint === "intraday";

  // Responsive breakpoints
  const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
  const isTablet = typeof window !== 'undefined' && window.innerWidth >= 768 && window.innerWidth < 1024;

  return (
    <div style={{
      position: 'fixed',
      left: isMobile ? 8 : 16,
      top: isMobile ? 80 : 100, // Below the header with more space
      zIndex: 10,
      background: themeStyles.panelBg,
      borderRadius: '8px',
      border: `1px solid ${themeStyles.borderColor}`,
      boxShadow: theme === 'dark'
        ? '0 4px 20px rgba(0, 0, 0, 0.4)'
        : '0 4px 20px rgba(0, 0, 0, 0.15)',
      padding: isMobile ? '8px' : '12px',
      display: 'flex',
      flexDirection: 'column',
      gap: '8px',
      width: isMobile ? '200px' : isTablet ? '180px' : '200px', // Responsive width
      backdropFilter: 'blur(8px)'
    }}>
      {/* Drawing Tools Section */}
      <div style={{
        borderBottom: `1px solid ${themeStyles.borderColor}`,
        paddingBottom: '8px'
      }}>
        <DrawingToolsButton
          onToolChange={onToolChange}
          onDrawingToggle={onDrawingToggle}
          isDrawingEnabled={isDrawingEnabled}
          currentTool={currentDrawingTool}
          theme={theme}
          onClearDrawings={onClearDrawings}
        />
      </div>

      {/* Indicators Section */}
      <div style={{
        borderBottom: `1px solid ${themeStyles.borderColor}`,
        paddingBottom: '8px'
      }}>
        <IndicatorsDropdown
          chart={chart}
          seriesData={seriesData}
          theme={theme}
        />
      </div>

      {/* Volume Toggle */}
      <button
        onClick={onVolumeToggle}
        style={{
          width: '100%',
          fontSize: '13px',
          padding: '10px 12px',
          borderRadius: '6px',
          background: showVolume ? themeStyles.activeBg : themeStyles.buttonBg,
          color: showVolume ? themeStyles.activeColor : themeStyles.textColor,
          border: `1px solid ${themeStyles.borderColor}`,
          cursor: 'pointer',
          transition: 'all 0.15s ease',
          fontWeight: '500',
          fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '6px'
        }}
        onMouseEnter={(e) => {
          if (!showVolume) {
            e.currentTarget.style.background = themeStyles.buttonHover;
          }
        }}
        onMouseLeave={(e) => {
          if (!showVolume) {
            e.currentTarget.style.background = showVolume ? themeStyles.activeBg : themeStyles.buttonBg;
          }
        }}
      >
        <span style={{ fontSize: '14px' }}>📊</span>
        <span>Volume</span>
      </button>

      {/* Load Previous Chart - Only for intraday */}
      {isIntraday && (
        <button
          onClick={onLoadPrevious}
          disabled={isLoadingOlder || !hasMoreData}
          style={{
            width: '100%',
            fontSize: '12px',
            padding: '8px 12px',
            borderRadius: '6px',
            background: isLoadingOlder ? 'rgba(59, 130, 246, 0.2)' : 'rgba(34, 197, 94, 0.2)',
            color: isLoadingOlder ? '#3b82f6' : '#22c55e',
            border: `1px solid ${isLoadingOlder ? 'rgba(59, 130, 246, 0.3)' : 'rgba(34, 197, 94, 0.3)'}`,
            cursor: isLoadingOlder || !hasMoreData ? 'not-allowed' : 'pointer',
            opacity: !hasMoreData ? 0.5 : 1,
            fontWeight: '500',
            transition: 'all 0.2s ease',
            fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
            textAlign: 'center'
          }}
        >
          {isLoadingOlder ? 'Loading...' : 'Load Previous'}
        </button>
      )}

      {/* Connection Status */}
      <div style={{
        borderTop: `1px solid ${themeStyles.borderColor}`,
        paddingTop: '8px',
        display: 'flex',
        justifyContent: 'center'
      }}>
        <span style={{
          fontSize: '11px',
          padding: '4px 8px',
          borderRadius: '12px',
          background: 'rgba(34, 197, 94, 0.2)',
          color: '#22c55e',
          border: '1px solid rgba(34, 197, 94, 0.3)',
          display: 'flex',
          alignItems: 'center',
          gap: '4px'
        }}>
          <div style={{
            width: '4px',
            height: '4px',
            borderRadius: '50%',
            background: '#22c55e',
            animation: 'pulse 2s infinite'
          }}></div>
          LIVE
        </span>
      </div>
    </div>
  );
}
