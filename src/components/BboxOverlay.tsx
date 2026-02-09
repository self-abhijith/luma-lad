'use client';

import React, { useRef, useEffect, useState } from 'react';
import { ZoomIn, ZoomOut, RotateCcw, Loader2 } from 'lucide-react';

interface Bbox {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface BboxOverlayProps {
  imageUrl: string;
  bboxes: Array<{
    bbox: Bbox;
    isSelected: boolean;
    id: number;
    fieldName?: string;
  }>;
  onBboxClick?: (id: number) => void;
}

export function BboxOverlay({ imageUrl, bboxes, onBboxClick }: BboxOverlayProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [imageDimensions, setImageDimensions] = useState({ width: 0, height: 0 });
  const imageRef = useRef<HTMLImageElement | null>(null);

  // Load image and set dimensions
  useEffect(() => {
    setImageLoaded(false);
    setImageError(null);

    const img = new Image();
    img.crossOrigin = 'anonymous';

    img.onload = () => {
      imageRef.current = img;
      setImageDimensions({ width: img.width, height: img.height });
      setImageLoaded(true);
    };

    img.onerror = () => {
      setImageError('Failed to load image. Check if the folder path is correct.');
      setImageLoaded(false);
    };

    img.src = imageUrl;

    return () => {
      img.onload = null;
      img.onerror = null;
    };
  }, [imageUrl]);

  // Draw canvas with image and bboxes
  useEffect(() => {
    if (!imageLoaded || !canvasRef.current || !imageRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = imageRef.current;

    // Set canvas size based on zoom
    canvas.width = img.width * zoom;
    canvas.height = img.height * zoom;

    // Clear and draw image
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    // Draw bboxes
    bboxes.forEach(({ bbox, isSelected, id, fieldName }) => {
      const scaledX = bbox.x * zoom;
      const scaledY = bbox.y * zoom;
      const scaledWidth = bbox.width * zoom;
      const scaledHeight = bbox.height * zoom;

      // Draw bbox rectangle
      ctx.strokeStyle = isSelected ? '#3B82F6' : '#10B981'; // Blue for selected, green for others
      ctx.lineWidth = isSelected ? 3 : 2;
      ctx.strokeRect(scaledX, scaledY, scaledWidth, scaledHeight);

      // Draw semi-transparent fill for selected
      if (isSelected) {
        ctx.fillStyle = 'rgba(59, 130, 246, 0.15)';
        ctx.fillRect(scaledX, scaledY, scaledWidth, scaledHeight);

        // Draw field name label
        if (fieldName) {
          const label = fieldName.length > 30 ? fieldName.substring(0, 27) + '...' : fieldName;
          ctx.font = `${12 * zoom}px sans-serif`;
          const textWidth = ctx.measureText(label).width;

          // Label background
          ctx.fillStyle = '#3B82F6';
          ctx.fillRect(scaledX, scaledY - 20 * zoom, textWidth + 8 * zoom, 18 * zoom);

          // Label text
          ctx.fillStyle = '#FFFFFF';
          ctx.fillText(label, scaledX + 4 * zoom, scaledY - 6 * zoom);
        }
      }
    });
  }, [imageLoaded, bboxes, zoom]);

  // Handle canvas click to detect bbox clicks
  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!canvasRef.current || !onBboxClick) return;

    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    const x = (e.clientX - rect.left) * scaleX / zoom;
    const y = (e.clientY - rect.top) * scaleY / zoom;

    // Find clicked bbox
    for (const { bbox, id } of bboxes) {
      if (
        x >= bbox.x &&
        x <= bbox.x + bbox.width &&
        y >= bbox.y &&
        y <= bbox.y + bbox.height
      ) {
        onBboxClick(id);
        break;
      }
    }
  };

  const handleZoomIn = () => setZoom((z) => Math.min(z + 0.25, 3));
  const handleZoomOut = () => setZoom((z) => Math.max(z - 0.25, 0.5));
  const handleResetZoom = () => setZoom(1);

  return (
    <div className="flex flex-col h-full">
      {/* Toolbar */}
      <div className="flex items-center justify-between p-2 bg-gray-100 border-b">
        <div className="flex items-center gap-2">
          <button
            onClick={handleZoomOut}
            className="p-1.5 hover:bg-gray-200 rounded"
            title="Zoom out"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="text-sm text-gray-600 min-w-[50px] text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button
            onClick={handleZoomIn}
            className="p-1.5 hover:bg-gray-200 rounded"
            title="Zoom in"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            onClick={handleResetZoom}
            className="p-1.5 hover:bg-gray-200 rounded ml-2"
            title="Reset zoom"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
        <div className="text-sm text-gray-500">
          {imageDimensions.width > 0 && (
            <span>
              {imageDimensions.width} x {imageDimensions.height} px
            </span>
          )}
        </div>
      </div>

      {/* Canvas container */}
      <div
        ref={containerRef}
        className="flex-1 overflow-auto bg-gray-800 relative"
      >
        {!imageLoaded && !imageError && (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="flex items-center gap-2 text-gray-400">
              <Loader2 className="w-5 h-5 animate-spin" />
              <span>Loading image...</span>
            </div>
          </div>
        )}

        {imageError && (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="text-center text-red-400 p-4">
              <p className="font-medium mb-2">Error loading image</p>
              <p className="text-sm">{imageError}</p>
            </div>
          </div>
        )}

        {imageLoaded && (
          <canvas
            ref={canvasRef}
            onClick={handleCanvasClick}
            className="cursor-crosshair"
            style={{
              maxWidth: '100%',
              height: 'auto',
            }}
          />
        )}
      </div>

      {/* Legend */}
      <div className="flex items-center gap-4 p-2 bg-gray-100 border-t text-xs text-gray-600">
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 border-2 border-green-500 rounded-sm"></div>
          <span>Fields with bbox</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 border-2 border-blue-500 bg-blue-100 rounded-sm"></div>
          <span>Selected field</span>
        </div>
      </div>
    </div>
  );
}
