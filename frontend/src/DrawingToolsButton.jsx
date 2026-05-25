import React, { useState } from 'react';

/**
 * Compact Drawing Tools Button for Top Panel
 */
export default function DrawingToolsButton({
  onToolChange,
  onDrawingToggle,
  isDrawingEnabled = false,
  currentTool = 'trendline',
  theme = 'dark',
  onClearDrawings,
  isMobile = false,
  isTablet = false
}) {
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

  // Available drawing tools
  const tools = [
    { id: 'trendline', name: 'Trendline', icon: '📈' },
    { id: 'horizontal', name: 'Horizontal Line', icon: '➖' },
    { id: 'rectangle', name: 'Rectangle', icon: '⬜' }
  ];

  const handleToolSelect = (toolId) => {
    if (onToolChange) {
      onToolChange(toolId);
    }
    setIsOpen(false);
  };

  const toggleDrawing = () => {
    if (onDrawingToggle) {
      onDrawingToggle(!isDrawingEnabled);
    }
    if (!isDrawingEnabled) {
      setIsOpen(false); // Close dropdown when enabling
    }
  };

  const clearAllDrawings = () => {
    if (onClearDrawings) {
      onClearDrawings();
    }
    setIsOpen(false);
  };

  const currentToolInfo = tools.find(t => t.id === currentTool);

  return (
    <div style={{ position: 'relative' }}>
      {/* Sensibull-style Drawing Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        style={{
          fontSize: isMobile ? '11px' : '13px',
          padding: isMobile ? '6px 8px' : '8px 12px',
          borderRadius: '4px',
          background: isDrawingEnabled ? themeStyles.activeBg : themeStyles.buttonBg,
          color: isDrawingEnabled ? themeStyles.activeColor : themeStyles.textColor,
          border: `1px solid ${themeStyles.borderColor}`,
          cursor: 'pointer',
          transition: 'all 0.15s ease',
          fontWeight: '400',
          fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          minWidth: '100px',
          justifyContent: 'space-between'
        }}
        onMouseEnter={(e) => {
          if (!isDrawingEnabled) {
            e.currentTarget.style.background = themeStyles.buttonHover;
          }
        }}
        onMouseLeave={(e) => {
          if (!isDrawingEnabled) {
            e.currentTarget.style.background = themeStyles.buttonBg;
          }
        }}
      >
        <span style={{ display: 'flex', alignItems: 'center', gap: isMobile ? '2px' : '4px' }}>
          <span style={{ fontSize: isMobile ? '12px' : '14px' }}>📐</span>
          {!isMobile && <span>{isDrawingEnabled ? currentToolInfo?.name || 'Drawing' : 'Drawing'}</span>}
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
          minWidth: isMobile ? 'auto' : '220px',
          width: isMobile ? 'calc(100vw - 40px)' : 'auto',
          maxWidth: isMobile ? '280px' : 'none',
          zIndex: 1000,
          boxShadow: theme === 'dark'
            ? '0 4px 20px rgba(0, 0, 0, 0.4)'
            : '0 4px 20px rgba(0, 0, 0, 0.15)',
          overflow: 'hidden'
        }}>
          {/* Enable/Disable Drawing */}
          <button
            onClick={toggleDrawing}
            style={{
              width: '100%',
              padding: isMobile ? '8px 10px' : '10px 12px',
              background: isDrawingEnabled ? themeStyles.activeBg : 'transparent',
              color: isDrawingEnabled ? themeStyles.activeColor : themeStyles.textColor,
              border: 'none',
              fontSize: isMobile ? '11px' : '13px',
              fontWeight: '400',
              fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
              cursor: 'pointer',
              transition: 'all 0.15s ease',
              textAlign: 'left',
              borderBottom: `1px solid ${themeStyles.borderColor}`,
              display: 'flex',
              alignItems: 'center',
              gap: isMobile ? '6px' : '8px'
            }}
            onMouseEnter={(e) => {
              if (!isDrawingEnabled) {
                e.currentTarget.style.background = themeStyles.buttonHover;
              }
            }}
            onMouseLeave={(e) => {
              if (!isDrawingEnabled) {
                e.currentTarget.style.background = 'transparent';
              }
            }}
          >
            <span style={{ fontSize: '14px' }}>
              {isDrawingEnabled ? '🎯' : '⭕'}
            </span>
            <span>{isDrawingEnabled ? 'Drawing Enabled' : 'Enable Drawing'}</span>
          </button>

          {/* Tool Selection */}
          {tools.map(tool => (
            <button
              key={tool.id}
              onClick={() => handleToolSelect(tool.id)}
              disabled={!isDrawingEnabled}
              style={{
                width: '100%',
                padding: '8px 12px',
                background: currentTool === tool.id && isDrawingEnabled 
                  ? themeStyles.activeBg 
                  : 'transparent',
                color: currentTool === tool.id && isDrawingEnabled 
                  ? themeStyles.activeColor 
                  : themeStyles.textColor,
                border: 'none',
                fontSize: '12px',
                cursor: isDrawingEnabled ? 'pointer' : 'not-allowed',
                opacity: isDrawingEnabled ? 1 : 0.5,
                transition: 'all 0.2s ease',
                textAlign: 'left',
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}
              onMouseEnter={(e) => {
                if (isDrawingEnabled && currentTool !== tool.id) {
                  e.currentTarget.style.background = themeStyles.buttonHover;
                }
              }}
              onMouseLeave={(e) => {
                if (isDrawingEnabled && currentTool !== tool.id) {
                  e.currentTarget.style.background = 'transparent';
                }
              }}
            >
              <span>{tool.icon}</span>
              <span>{tool.name}</span>
            </button>
          ))}

          {/* Clear Drawings */}
          <button
            onClick={clearAllDrawings}
            style={{
              width: '100%',
              padding: '6px 12px',
              background: 'transparent',
              color: '#ef4444',
              border: 'none',
              borderTop: `1px solid ${themeStyles.borderColor}`,
              fontSize: '11px',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
              textAlign: 'left'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = 'rgba(239, 68, 68, 0.1)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'transparent';
            }}
          >
            🗑️ Clear All Drawings
          </button>
        </div>
      )}
    </div>
  );
}
