import React, { useRef, useEffect, useState } from 'react';

/**
 * Simplified Drawing Tools Component
 * Provides basic drawing functionality with pixel coordinates
 */
export default function DrawingTools({
  chart,
  isEnabled = false,
  tool = 'trendline',
  onDrawingComplete,
  theme = 'dark'
}) {
  const canvasRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [startPoint, setStartPoint] = useState(null);
  const [currentPoint, setCurrentPoint] = useState(null);
  const [drawings, setDrawings] = useState([]);

  // Theme-based colors
  const colors = theme === 'dark' ? {
    line: '#3b82f6',
    text: '#d1d4dc',
    background: 'rgba(59, 130, 246, 0.1)'
  } : {
    line: '#2563eb',
    text: '#374151',
    background: 'rgba(37, 99, 235, 0.1)'
  };

  useEffect(() => {
    if (!canvasRef.current) return;

    const canvas = canvasRef.current;
    const container = canvas.parentElement;

    if (!container) return;

    // Set canvas size to match container
    const rect = container.getBoundingClientRect();
    canvas.width = rect.width * window.devicePixelRatio;
    canvas.height = rect.height * window.devicePixelRatio;
    canvas.style.width = rect.width + 'px';
    canvas.style.height = rect.height + 'px';

    const ctx = canvas.getContext('2d');
    ctx.scale(window.devicePixelRatio, window.devicePixelRatio);

    // Redraw all existing drawings
    redrawCanvas();
  }, [drawings, theme, isEnabled]);

  const redrawCanvas = () => {
    if (!canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const rect = canvas.getBoundingClientRect();

    // Clear canvas
    ctx.clearRect(0, 0, rect.width, rect.height);

    // Draw all saved drawings
    drawings.forEach(drawing => {
      drawShape(ctx, drawing);
    });

    // Draw current drawing if in progress
    if (isDrawing && startPoint && currentPoint) {
      const tempDrawing = {
        type: tool,
        start: startPoint,
        end: currentPoint,
        color: colors.line
      };
      drawShape(ctx, tempDrawing);
    }
  };

  const drawShape = (ctx, drawing) => {
    if (!drawing || !drawing.start || !drawing.end) return;

    // Use pixel coordinates directly (much simpler)
    const startX = drawing.start.x;
    const startY = drawing.start.y;
    const endX = drawing.end.x;
    const endY = drawing.end.y;

    if (startX === undefined || startY === undefined || endX === undefined || endY === undefined) return;

    ctx.strokeStyle = drawing.color || colors.line;
    ctx.lineWidth = 2;
    ctx.setLineDash([]);

    switch (drawing.type) {
      case 'trendline':
        // Draw trendline
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.lineTo(endX, endY);
        ctx.stroke();

        // Draw simple labels
        ctx.fillStyle = colors.text;
        ctx.font = '11px -apple-system, BlinkMacSystemFont, sans-serif';
        ctx.fillText('●', startX - 3, startY + 3);
        ctx.fillText('●', endX - 3, endY + 3);
        break;

      case 'horizontal':
        // Draw horizontal line across canvas
        const canvas = ctx.canvas;
        ctx.beginPath();
        ctx.moveTo(0, startY);
        ctx.lineTo(canvas.width / window.devicePixelRatio, startY);
        ctx.stroke();

        // Simple label
        ctx.fillStyle = colors.text;
        ctx.font = '11px -apple-system, BlinkMacSystemFont, sans-serif';
        ctx.fillText('—', 5, startY - 5);
        break;

      case 'rectangle':
        // Draw rectangle
        const width = endX - startX;
        const height = endY - startY;

        ctx.fillStyle = colors.background;
        ctx.fillRect(startX, startY, width, height);

        ctx.strokeStyle = colors.line;
        ctx.strokeRect(startX, startY, width, height);
        break;
    }
  };

  const handleMouseDown = (e) => {
    if (!isEnabled) return;

    e.preventDefault();
    e.stopPropagation();

    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    console.log(`🎯 Drawing started at pixel: (${x}, ${y})`);

    // Use simple pixel coordinates
    setStartPoint({ x, y });
    setCurrentPoint({ x, y });
    setIsDrawing(true);
  };

  const handleMouseMove = (e) => {
    if (!isDrawing) return;

    e.preventDefault();

    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    // Use simple pixel coordinates
    setCurrentPoint({ x, y });
    redrawCanvas();
  };

  const handleMouseUp = (e) => {
    if (!isDrawing || !startPoint || !currentPoint) return;

    e.preventDefault();

    // Save the drawing with pixel coordinates
    const newDrawing = {
      id: Date.now(),
      type: tool,
      start: startPoint,
      end: currentPoint,
      color: colors.line,
      timestamp: new Date().toISOString()
    };

    console.log(`✅ Drawing completed:`, newDrawing);
    setDrawings(prev => [...prev, newDrawing]);
    setIsDrawing(false);
    setStartPoint(null);
    setCurrentPoint(null);

    if (onDrawingComplete) {
      onDrawingComplete(newDrawing);
    }
  };

  const clearDrawings = () => {
    setDrawings([]);
    if (canvasRef.current) {
      const ctx = canvasRef.current.getContext('2d');
      const rect = canvasRef.current.getBoundingClientRect();
      ctx.clearRect(0, 0, rect.width, rect.height);
    }
  };

  // Expose clear function to parent (simplified)
  useEffect(() => {
    if (window) {
      window.clearDrawings = clearDrawings;
    }
  }, []);

  if (!isEnabled) return null;

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        pointerEvents: isEnabled ? 'auto' : 'none',
        cursor: isEnabled ? 'crosshair' : 'default',
        zIndex: 10
      }}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
    />
  );
}
