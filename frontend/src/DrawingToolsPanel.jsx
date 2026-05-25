import React, { useState } from 'react';

/**
 * Drawing Tools Panel Component
 * Controls for enabling/disabling drawing tools and selecting tool types
 */
export default function DrawingToolsPanel({ 
  onToolChange, 
  onDrawingToggle, 
  isDrawingEnabled = false,
  currentTool = 'trendline',
  theme = 'dark',
  onClearDrawings
}) {
  const [isExpanded, setIsExpanded] = useState(false);

  // Theme-based styles
  const themeStyles = theme === 'dark' ? {
    background: 'rgba(11, 14, 17, 0.95)',
    textColor: '#d1d4dc',
    borderColor: 'rgba(255, 255, 255, 0.1)',
    buttonBg: 'rgba(255, 255, 255, 0.05)',
    buttonHover: 'rgba(255, 255, 255, 0.1)',
    activeBg: 'rgba(59, 130, 246, 0.2)',
    activeColor: '#3b82f6'
  } : {
    background: 'rgba(255, 255, 255, 0.95)',
    textColor: '#333333',
    borderColor: 'rgba(0, 0, 0, 0.1)',
    buttonBg: 'rgba(0, 0, 0, 0.05)',
    buttonHover: 'rgba(0, 0, 0, 0.1)',
    activeBg: 'rgba(37, 99, 235, 0.2)',
    activeColor: '#2563eb'
  };

  // Available drawing tools
  const tools = [
    { id: 'trendline', name: 'Trendline', icon: '📈', description: 'Draw trend lines' },
    { id: 'horizontal', name: 'Horizontal Line', icon: '➖', description: 'Draw horizontal support/resistance' },
    { id: 'rectangle', name: 'Rectangle', icon: '⬜', description: 'Draw rectangular areas' }
  ];

  const handleToolSelect = (toolId) => {
    if (onToolChange) {
      onToolChange(toolId);
    }
  };

  const toggleDrawing = () => {
    if (onDrawingToggle) {
      onDrawingToggle(!isDrawingEnabled);
    }
  };

  const clearAllDrawings = () => {
    if (onClearDrawings) {
      onClearDrawings();
    }
  };

  return (
    <div style={{
      position: 'fixed',
      bottom: 16,
      left: 16,
      zIndex: 10,
      background: themeStyles.background,
      borderRadius: '8px',
      border: `1px solid ${themeStyles.borderColor}`,
      backdropFilter: 'blur(10px)',
      minWidth: '200px',
      boxShadow: theme === 'dark' ? '0 8px 32px rgba(0, 0, 0, 0.3)' : '0 8px 32px rgba(0, 0, 0, 0.1)'
    }}>
      {/* Header */}
      <div style={{
        padding: '12px 16px',
        borderBottom: `1px solid ${themeStyles.borderColor}`,
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center'
      }}>
        <h4 style={{
          margin: 0,
          color: themeStyles.textColor,
          fontSize: '14px',
          fontWeight: '600'
        }}>
          ✏️ Drawing Tools
        </h4>
        
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          style={{
            background: 'transparent',
            border: 'none',
            color: themeStyles.textColor,
            cursor: 'pointer',
            fontSize: '12px'
          }}
        >
          {isExpanded ? '▼' : '▶'}
        </button>
      </div>

      {/* Main Controls */}
      <div style={{ padding: '12px 16px' }}>
        {/* Enable/Disable Drawing */}
        <button
          onClick={toggleDrawing}
          style={{
            width: '100%',
            padding: '8px 12px',
            marginBottom: '12px',
            background: isDrawingEnabled ? themeStyles.activeBg : themeStyles.buttonBg,
            color: isDrawingEnabled ? themeStyles.activeColor : themeStyles.textColor,
            border: `1px solid ${isDrawingEnabled ? themeStyles.activeColor : themeStyles.borderColor}`,
            borderRadius: '6px',
            fontSize: '12px',
            fontWeight: '500',
            cursor: 'pointer',
            transition: 'all 0.2s ease'
          }}
        >
          {isDrawingEnabled ? '🎯 Drawing Enabled' : '⭕ Enable Drawing'}
        </button>

        {/* Tool Selection */}
        {isExpanded && (
          <>
            <div style={{
              marginBottom: '12px',
              paddingBottom: '8px',
              borderBottom: `1px solid ${themeStyles.borderColor}`
            }}>
              <label style={{
                display: 'block',
                color: themeStyles.textColor,
                fontSize: '12px',
                fontWeight: '500',
                marginBottom: '8px'
              }}>
                Select Tool:
              </label>
              
              {tools.map(tool => (
                <button
                  key={tool.id}
                  onClick={() => handleToolSelect(tool.id)}
                  disabled={!isDrawingEnabled}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    margin: '2px 0',
                    background: currentTool === tool.id && isDrawingEnabled 
                      ? themeStyles.activeBg 
                      : themeStyles.buttonBg,
                    color: currentTool === tool.id && isDrawingEnabled 
                      ? themeStyles.activeColor 
                      : themeStyles.textColor,
                    border: `1px solid ${currentTool === tool.id && isDrawingEnabled 
                      ? themeStyles.activeColor 
                      : themeStyles.borderColor}`,
                    borderRadius: '4px',
                    fontSize: '12px',
                    cursor: isDrawingEnabled ? 'pointer' : 'not-allowed',
                    opacity: isDrawingEnabled ? 1 : 0.5,
                    transition: 'all 0.2s ease',
                    textAlign: 'left',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px'
                  }}
                >
                  <span>{tool.icon}</span>
                  <div>
                    <div style={{ fontWeight: '500' }}>{tool.name}</div>
                    <div style={{ 
                      fontSize: '10px', 
                      opacity: 0.7,
                      marginTop: '2px'
                    }}>
                      {tool.description}
                    </div>
                  </div>
                </button>
              ))}
            </div>

            {/* Clear Drawings */}
            <button
              onClick={clearAllDrawings}
              style={{
                width: '100%',
                padding: '6px 12px',
                background: 'rgba(239, 68, 68, 0.2)',
                color: '#ef4444',
                border: '1px solid rgba(239, 68, 68, 0.3)',
                borderRadius: '4px',
                fontSize: '11px',
                cursor: 'pointer',
                transition: 'all 0.2s ease'
              }}
            >
              🗑️ Clear All Drawings
            </button>
          </>
        )}

        {/* Current Status */}
        {!isExpanded && (
          <div style={{
            fontSize: '11px',
            color: themeStyles.textColor,
            opacity: 0.7,
            textAlign: 'center'
          }}>
            {isDrawingEnabled 
              ? `Active: ${tools.find(t => t.id === currentTool)?.name || 'Unknown'}`
              : 'Click to expand tools'
            }
          </div>
        )}
      </div>
    </div>
  );
}
