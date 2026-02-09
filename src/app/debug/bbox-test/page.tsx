'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import { Upload, Loader2, AlertCircle, Eye, EyeOff, Box, Type, ZoomIn, ZoomOut } from 'lucide-react';
import { cn } from '@/lib/utils';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8001/api/v1';

interface BboxPixels {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface TextBlock {
  text: string;
  confidence: number;
  block_type: 'LINE' | 'WORD';
  bbox_normalized?: {
    left: number;
    top: number;
    width: number;
    height: number;
  };
  bbox_pixels: BboxPixels;
}

interface TextractResponse {
  status: string;
  message: string;
  image_info: {
    filename?: string;
    path?: string;
    width: number;
    height: number;
    size_bytes: number;
  };
  extraction_stats: {
    total_blocks: number;
    line_blocks: number;
    word_blocks: number;
  };
  text_blocks: TextBlock[];
  word_blocks: TextBlock[];
  test_duration_seconds: number;
  timestamp: string;
}

type ViewMode = 'lines' | 'words' | 'both';

export default function BboxTestPage() {
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [response, setResponse] = useState<TextractResponse | null>(null);
  const [showBboxes, setShowBboxes] = useState(true);
  const [viewMode, setViewMode] = useState<ViewMode>('lines');
  const [hoveredBlock, setHoveredBlock] = useState<TextBlock | null>(null);
  const [scale, setScale] = useState(1);
  const [confidenceThreshold, setConfidenceThreshold] = useState(0);
  const [displayedDimensions, setDisplayedDimensions] = useState({ width: 0, height: 0 });

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);

  // Scale coordinates from original image dimensions to displayed dimensions
  const scaleCoordinates = useCallback((bbox: BboxPixels): BboxPixels => {
    if (!response || displayedDimensions.width === 0) return bbox;

    const scaleX = displayedDimensions.width / response.image_info.width;
    const scaleY = displayedDimensions.height / response.image_info.height;

    return {
      x: Math.round(bbox.x * scaleX),
      y: Math.round(bbox.y * scaleY),
      width: Math.round(bbox.width * scaleX),
      height: Math.round(bbox.height * scaleY)
    };
  }, [response, displayedDimensions]);

  // Update displayed dimensions when image loads or window resizes
  const updateDisplayedDimensions = useCallback(() => {
    if (imageRef.current) {
      setDisplayedDimensions({
        width: imageRef.current.clientWidth,
        height: imageRef.current.clientHeight
      });
    }
  }, []);

  // Handle window resize
  useEffect(() => {
    window.addEventListener('resize', updateDisplayedDimensions);
    return () => window.removeEventListener('resize', updateDisplayedDimensions);
  }, [updateDisplayedDimensions]);

  const handleFileChange = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith('image/')) {
      setError('Please upload an image file (JPG, PNG, etc.)');
      return;
    }

    setImageFile(file);
    setImageUrl(URL.createObjectURL(file));
    setError(null);
    setResponse(null);
    setScale(1);
  }, []);

  const processImage = useCallback(async () => {
    if (!imageFile) return;

    setIsLoading(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append('image_file', imageFile);

      const res = await fetch(`${API_BASE_URL}/aws-test/textract-bbox-upload`, {
        method: 'POST',
        body: formData,
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({ detail: 'Unknown error' }));
        throw new Error(errorData.detail || `HTTP error! status: ${res.status}`);
      }

      const data: TextractResponse = await res.json();
      setResponse(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to process image');
    } finally {
      setIsLoading(false);
    }
  }, [imageFile]);

  const getBlocksToRender = useCallback(() => {
    if (!response) return [];

    let blocks: TextBlock[] = [];
    if (viewMode === 'lines' || viewMode === 'both') {
      blocks = [...blocks, ...response.text_blocks];
    }
    if (viewMode === 'words' || viewMode === 'both') {
      blocks = [...blocks, ...response.word_blocks];
    }

    return blocks.filter(b => b.confidence >= confidenceThreshold);
  }, [response, viewMode, confidenceThreshold]);

  const getBlockColor = (block: TextBlock, isHovered: boolean) => {
    if (isHovered) return 'rgba(255, 215, 0, 0.8)'; // Gold for hovered

    if (block.block_type === 'LINE') {
      if (block.confidence >= 95) return 'rgba(34, 197, 94, 0.6)'; // Green for high confidence
      if (block.confidence >= 80) return 'rgba(59, 130, 246, 0.6)'; // Blue for medium
      return 'rgba(249, 115, 22, 0.6)'; // Orange for low
    } else {
      if (block.confidence >= 95) return 'rgba(16, 185, 129, 0.5)'; // Emerald for words
      if (block.confidence >= 80) return 'rgba(99, 102, 241, 0.5)'; // Indigo
      return 'rgba(245, 158, 11, 0.5)'; // Amber
    }
  };

  const handleZoom = (direction: 'in' | 'out') => {
    setScale(prev => {
      if (direction === 'in') return Math.min(prev + 0.25, 3);
      return Math.max(prev - 0.25, 0.5);
    });
  };

  return (
    <div className="min-h-screen bg-gray-900 text-white">
      {/* Header */}
      <header className="bg-gray-800 border-b border-gray-700 sticky top-0 z-50">
        <div className="max-w-screen-2xl mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-gradient-to-br from-purple-600 to-pink-600 rounded-lg flex items-center justify-center">
                <Box className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold">Textract Bbox Visualizer</h1>
                <p className="text-sm text-gray-400">Debug tool for bounding box accuracy testing</p>
              </div>
            </div>

            {response && (
              <div className="flex items-center gap-4 text-sm">
                <span className="text-gray-400">
                  Lines: <span className="text-green-400">{response.extraction_stats?.line_blocks ?? 0}</span>
                </span>
                <span className="text-gray-400">
                  Words: <span className="text-blue-400">{response.extraction_stats?.word_blocks ?? 0}</span>
                </span>
                <span className="text-gray-400">
                  Time: <span className="text-yellow-400">{(response.test_duration_seconds * 1000).toFixed(0)}ms</span>
                </span>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-screen-2xl mx-auto px-4 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Controls Panel */}
          <div className="lg:col-span-1 space-y-4">
            {/* Upload Section */}
            <div className="bg-gray-800 rounded-xl p-4 border border-gray-700">
              <h2 className="text-sm font-semibold text-gray-300 mb-3 flex items-center gap-2">
                <Upload className="w-4 h-4" />
                Upload Image
              </h2>

              <label className="cursor-pointer block">
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <div className="border-2 border-dashed border-gray-600 rounded-lg p-4 text-center hover:border-purple-500 hover:bg-gray-700/50 transition-all">
                  <Type className="w-8 h-8 mx-auto mb-2 text-gray-500" />
                  <p className="text-sm text-gray-400">
                    {imageFile ? imageFile.name : 'Click to select image'}
                  </p>
                </div>
              </label>

              {imageFile && (
                <button
                  onClick={processImage}
                  disabled={isLoading}
                  className="w-full mt-3 px-4 py-2 bg-purple-600 hover:bg-purple-700 disabled:bg-gray-600 rounded-lg font-medium transition-colors flex items-center justify-center gap-2"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Processing...
                    </>
                  ) : (
                    <>
                      <Box className="w-4 h-4" />
                      Extract Bboxes
                    </>
                  )}
                </button>
              )}
            </div>

            {/* View Controls */}
            {response && (
              <div className="bg-gray-800 rounded-xl p-4 border border-gray-700 space-y-4">
                <h2 className="text-sm font-semibold text-gray-300">View Controls</h2>

                {/* Toggle Bboxes */}
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-400">Show Boxes</span>
                  <button
                    onClick={() => setShowBboxes(!showBboxes)}
                    className={cn(
                      'p-2 rounded-lg transition-colors',
                      showBboxes ? 'bg-purple-600' : 'bg-gray-700'
                    )}
                  >
                    {showBboxes ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                  </button>
                </div>

                {/* View Mode */}
                <div>
                  <span className="text-sm text-gray-400 block mb-2">Block Type</span>
                  <div className="flex gap-1">
                    {(['lines', 'words', 'both'] as ViewMode[]).map(mode => (
                      <button
                        key={mode}
                        onClick={() => setViewMode(mode)}
                        className={cn(
                          'flex-1 px-3 py-1.5 text-xs rounded-lg transition-colors capitalize',
                          viewMode === mode
                            ? 'bg-purple-600 text-white'
                            : 'bg-gray-700 text-gray-400 hover:bg-gray-600'
                        )}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Zoom Controls */}
                <div>
                  <span className="text-sm text-gray-400 block mb-2">Zoom: {Math.round(scale * 100)}%</span>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleZoom('out')}
                      className="flex-1 px-3 py-1.5 bg-gray-700 rounded-lg hover:bg-gray-600 transition-colors flex items-center justify-center"
                    >
                      <ZoomOut className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setScale(1)}
                      className="flex-1 px-3 py-1.5 bg-gray-700 rounded-lg hover:bg-gray-600 transition-colors text-xs"
                    >
                      Reset
                    </button>
                    <button
                      onClick={() => handleZoom('in')}
                      className="flex-1 px-3 py-1.5 bg-gray-700 rounded-lg hover:bg-gray-600 transition-colors flex items-center justify-center"
                    >
                      <ZoomIn className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Confidence Threshold */}
                <div>
                  <span className="text-sm text-gray-400 block mb-2">
                    Min Confidence: {confidenceThreshold}%
                  </span>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={confidenceThreshold}
                    onChange={(e) => setConfidenceThreshold(Number(e.target.value))}
                    className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer"
                  />
                </div>

                {/* Legend */}
                <div>
                  <span className="text-sm text-gray-400 block mb-2">Legend</span>
                  <div className="space-y-1 text-xs">
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded bg-green-500/60" />
                      <span className="text-gray-400">High Confidence (&gt;95%)</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded bg-blue-500/60" />
                      <span className="text-gray-400">Medium Confidence (80-95%)</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded bg-orange-500/60" />
                      <span className="text-gray-400">Low Confidence (&lt;80%)</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded bg-yellow-400/80" />
                      <span className="text-gray-400">Hovered</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Hovered Block Info */}
            {hoveredBlock && (
              <div className="bg-gray-800 rounded-xl p-4 border border-yellow-500/50">
                <h2 className="text-sm font-semibold text-yellow-400 mb-2">Selected Block</h2>
                <div className="space-y-2 text-sm">
                  <p className="text-white font-mono bg-gray-900 p-2 rounded break-all">
                    &quot;{hoveredBlock.text}&quot;
                  </p>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="text-gray-400">Confidence:</div>
                    <div className={cn(
                      hoveredBlock.confidence >= 95 ? 'text-green-400' :
                      hoveredBlock.confidence >= 80 ? 'text-blue-400' : 'text-orange-400'
                    )}>{hoveredBlock.confidence.toFixed(1)}%</div>
                    <div className="text-gray-400">Type:</div>
                    <div className="text-white">{hoveredBlock.block_type}</div>
                    <div className="text-gray-400">Original Pos:</div>
                    <div className="text-gray-500">
                      ({hoveredBlock.bbox_pixels.x}, {hoveredBlock.bbox_pixels.y})
                    </div>
                    <div className="text-gray-400">Scaled Pos:</div>
                    <div className="text-white">
                      ({scaleCoordinates(hoveredBlock.bbox_pixels).x}, {scaleCoordinates(hoveredBlock.bbox_pixels).y})
                    </div>
                    <div className="text-gray-400">Size:</div>
                    <div className="text-white">
                      {scaleCoordinates(hoveredBlock.bbox_pixels).width} x {scaleCoordinates(hoveredBlock.bbox_pixels).height}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Debug: Dimension Info */}
            {response && displayedDimensions.width > 0 && (
              <div className="bg-gray-800 rounded-xl p-4 border border-gray-700">
                <h2 className="text-sm font-semibold text-gray-300 mb-2">Dimension Info</h2>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="text-gray-400">Original:</div>
                  <div className="text-white">{response.image_info.width} x {response.image_info.height}</div>
                  <div className="text-gray-400">Displayed:</div>
                  <div className="text-white">{displayedDimensions.width} x {displayedDimensions.height}</div>
                  <div className="text-gray-400">Scale Factor:</div>
                  <div className="text-purple-400">
                    {(displayedDimensions.width / response.image_info.width).toFixed(3)}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Image Viewer */}
          <div className="lg:col-span-3">
            {error && (
              <div className="bg-red-900/50 border border-red-500 rounded-xl p-4 mb-4 flex items-center gap-3">
                <AlertCircle className="w-5 h-5 text-red-400" />
                <span className="text-red-200">{error}</span>
              </div>
            )}

            {!imageUrl ? (
              <div className="bg-gray-800 rounded-xl border border-gray-700 p-12 text-center">
                <Box className="w-16 h-16 mx-auto mb-4 text-gray-600" />
                <h2 className="text-xl font-semibold text-gray-400 mb-2">No Image Selected</h2>
                <p className="text-gray-500">Upload an image to visualize Textract bounding boxes</p>
              </div>
            ) : (
              <div className="bg-gray-800 rounded-xl border border-gray-700 overflow-hidden">
                <div className="overflow-auto max-h-[calc(100vh-200px)]">
                  <div
                    className="relative inline-block"
                    style={{ transform: `scale(${scale})`, transformOrigin: 'top left' }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      ref={imageRef}
                      src={imageUrl}
                      alt="Uploaded image"
                      className="block"
                      onLoad={() => {
                        // Track displayed dimensions for coordinate scaling
                        updateDisplayedDimensions();
                        if (imageRef.current && canvasRef.current) {
                          canvasRef.current.width = imageRef.current.naturalWidth;
                          canvasRef.current.height = imageRef.current.naturalHeight;
                        }
                      }}
                    />

                    {/* Bbox Overlay */}
                    {showBboxes && response && displayedDimensions.width > 0 && (
                      <svg
                        className="absolute top-0 left-0 pointer-events-none"
                        width={displayedDimensions.width}
                        height={displayedDimensions.height}
                        style={{ pointerEvents: 'auto' }}
                      >
                        {getBlocksToRender().map((block, idx) => {
                          const isHovered = hoveredBlock === block;
                          const color = getBlockColor(block, isHovered);
                          const scaledBbox = scaleCoordinates(block.bbox_pixels);

                          return (
                            <g key={`${block.block_type}-${idx}`}>
                              <rect
                                x={scaledBbox.x}
                                y={scaledBbox.y}
                                width={scaledBbox.width}
                                height={scaledBbox.height}
                                fill={color}
                                stroke={isHovered ? 'gold' : block.block_type === 'LINE' ? '#22c55e' : '#3b82f6'}
                                strokeWidth={isHovered ? 3 : 1}
                                className="cursor-pointer transition-all"
                                onMouseEnter={() => setHoveredBlock(block)}
                                onMouseLeave={() => setHoveredBlock(null)}
                              />
                            </g>
                          );
                        })}
                      </svg>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Text Blocks Table */}
        {response && (
          <div className="mt-6 bg-gray-800 rounded-xl border border-gray-700 overflow-hidden">
            <div className="p-4 border-b border-gray-700">
              <h2 className="text-lg font-semibold">Extracted Text Blocks ({getBlocksToRender().length})</h2>
            </div>
            <div className="overflow-x-auto max-h-96">
              <table className="w-full text-sm">
                <thead className="bg-gray-900 sticky top-0">
                  <tr>
                    <th className="px-4 py-2 text-left text-gray-400">#</th>
                    <th className="px-4 py-2 text-left text-gray-400">Text</th>
                    <th className="px-4 py-2 text-left text-gray-400">Type</th>
                    <th className="px-4 py-2 text-left text-gray-400">Confidence</th>
                    <th className="px-4 py-2 text-left text-gray-400">Position (x, y)</th>
                    <th className="px-4 py-2 text-left text-gray-400">Size (w x h)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-700">
                  {getBlocksToRender().map((block, idx) => (
                    <tr
                      key={`table-${block.block_type}-${idx}`}
                      className={cn(
                        'hover:bg-gray-700/50 cursor-pointer transition-colors',
                        hoveredBlock === block && 'bg-yellow-900/30'
                      )}
                      onMouseEnter={() => setHoveredBlock(block)}
                      onMouseLeave={() => setHoveredBlock(null)}
                    >
                      <td className="px-4 py-2 text-gray-500">{idx + 1}</td>
                      <td className="px-4 py-2 font-mono text-white max-w-md truncate">
                        {block.text}
                      </td>
                      <td className="px-4 py-2">
                        <span className={cn(
                          'px-2 py-0.5 rounded text-xs',
                          block.block_type === 'LINE'
                            ? 'bg-green-900/50 text-green-400'
                            : 'bg-blue-900/50 text-blue-400'
                        )}>
                          {block.block_type}
                        </span>
                      </td>
                      <td className="px-4 py-2">
                        <span className={cn(
                          block.confidence >= 95 ? 'text-green-400' :
                          block.confidence >= 80 ? 'text-blue-400' : 'text-orange-400'
                        )}>
                          {block.confidence.toFixed(1)}%
                        </span>
                      </td>
                      <td className="px-4 py-2 text-gray-400">
                        ({block.bbox_pixels.x}, {block.bbox_pixels.y})
                      </td>
                      <td className="px-4 py-2 text-gray-400">
                        {block.bbox_pixels.width} x {block.bbox_pixels.height}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
