// CanvasBoard.jsx
import React, { useEffect, useRef } from 'react';
import { Canvas } from 'fabric'; // v6 Import

const CanvasBoard = ({ onCanvasReady, onSelectionChange }) => {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!canvasRef.current) return;

    // Initialize
    const canvas = new Canvas(canvasRef.current, {
      height: 600,
      width: 600,
      backgroundColor: '#ffffff',
    });

    // Add Event Listeners for Toolbar
    const handleSelection = () => {
      onSelectionChange(canvas.getActiveObject());
    };

    canvas.on('selection:created', handleSelection);
    canvas.on('selection:updated', handleSelection);
    canvas.on('selection:cleared', () => onSelectionChange(null));

    // Send canvas instance back to parent
    if (onCanvasReady) {
      onCanvasReady(canvas);
    }

    return () => {
      canvas.dispose();
    };
  }, []);

  return (
    <div className="flex-1 bg-gray-100 flex items-center justify-center relative">
      <div className="shadow-2xl border border-gray-300">
        <canvas ref={canvasRef} />
      </div>
    </div>
  );
};

export default CanvasBoard;