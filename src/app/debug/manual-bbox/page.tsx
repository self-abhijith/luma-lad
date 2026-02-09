'use client';

import { useState, useRef, useCallback } from 'react';
import { Upload, Plus, Trash2, Eye, EyeOff, Copy, Check, ZoomIn, ZoomOut } from 'lucide-react';
import { cn } from '@/lib/utils';

interface BBox {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  label?: string;
  color: string;
}

const COLORS = [
  'rgba(239, 68, 68, 0.6)',   // Red
  'rgba(34, 197, 94, 0.6)',   // Green
  'rgba(59, 130, 246, 0.6)',  // Blue
  'rgba(168, 85, 247, 0.6)',  // Purple
  'rgba(249, 115, 22, 0.6)',  // Orange
  'rgba(236, 72, 153, 0.6)',  // Pink
  'rgba(14, 165, 233, 0.6)',  // Cyan
  'rgba(234, 179, 8, 0.6)',   // Yellow
];

export default function ManualBboxPage() {
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [imageDimensions, setImageDimensions] = useState({ width: 0, height: 0 });
  const [displayedDimensions, setDisplayedDimensions] = useState({ width: 0, height: 0 });
  const [bboxes, setBboxes] = useState<BBox[]>([]);
  const [bboxInput, setBboxInput] = useState('');
  const [labelInput, setLabelInput] = useState('');
  const [showBboxes, setShowBboxes] = useState(true);
  const [hoveredBbox, setHoveredBbox] = useState<string | null>(null);
  const [scale, setScale] = useState(1);
  const [copied, setCopied] = useState(false);

  const imageRef = useRef<HTMLImageElement>(null);
  const colorIndex = useRef(0);

  const getNextColor = () => {
    const color = COLORS[colorIndex.current % COLORS.length];
    colorIndex.current++;
    return color;
  };

  const handleFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('Please upload an image file (JPG, PNG, etc.)');
      return;
    }

    setImageFile(file);
    setImageUrl(URL.createObjectURL(file));
    setBboxes([]);
    setScale(1);
  }, []);

  const handleImageLoad = useCallback(() => {
    if (imageRef.current) {
      setImageDimensions({
        width: imageRef.current.naturalWidth,
        height: imageRef.current.naturalHeight
      });
      setDisplayedDimensions({
        width: imageRef.current.clientWidth,
        height: imageRef.current.clientHeight
      });
    }
  }, []);

  const parseBboxInput = (input: string): { x: number; y: number; width: number; height: number } | null => {
    // Support formats:
    // - "281,1156,414,23" (x,y,w,h)
    // - "x:281,y:1156,w:414,h:23"
    // - "281 1156 414 23" (space separated)

    const cleanInput = input.trim();

    // Try comma-separated format
    let parts = cleanInput.split(',').map(p => p.trim());

    // Try space-separated format
    if (parts.length !== 4) {
      parts = cleanInput.split(/\s+/);
    }

    // Try key:value format
    if (parts.length !== 4) {
      const matches = cleanInput.match(/(\d+)/g);
      if (matches && matches.length >= 4) {
        parts = matches.slice(0, 4);
      }
    }

    if (parts.length >= 4) {
      const nums = parts.map(p => parseInt(p.replace(/\D/g, ''), 10));
      if (nums.every(n => !isNaN(n))) {
        return { x: nums[0], y: nums[1], width: nums[2], height: nums[3] };
      }
    }

    return null;
  };

  const addBbox = useCallback(() => {
    const parsed = parseBboxInput(bboxInput);
    if (!parsed) {
      alert('Invalid bbox format. Use: x,y,width,height (e.g., 281,1156,414,23)');
      return;
    }

    const newBbox: BBox = {
      id: Date.now().toString(),
      ...parsed,
      label: labelInput || `Box ${bboxes.length + 1}`,
      color: getNextColor()
    };

    setBboxes(prev => [...prev, newBbox]);
    setBboxInput('');
    setLabelInput('');
  }, [bboxInput, labelInput, bboxes.length]);

  const removeBbox = useCallback((id: string) => {
    setBboxes(prev => prev.filter(b => b.id !== id));
  }, []);

  const clearAll = useCallback(() => {
    setBboxes([]);
    colorIndex.current = 0;
  }, []);

  const scaleCoordinates = useCallback((bbox: BBox) => {
    if (imageDimensions.width === 0) return bbox;

    const scaleX = displayedDimensions.width / imageDimensions.width;
    const scaleY = displayedDimensions.height / imageDimensions.height;

    return {
      ...bbox,
      x: Math.round(bbox.x * scaleX),
      y: Math.round(bbox.y * scaleY),
      width: Math.round(bbox.width * scaleX),
      height: Math.round(bbox.height * scaleY)
    };
  }, [imageDimensions, displayedDimensions]);

  const copyBboxFormat = useCallback(() => {
    const formatted = bboxes.map(b =>
      `<!--b:${b.x},${b.y},${b.width},${b.height}-->`
    ).join('\n');
    navigator.clipboard.writeText(formatted);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [bboxes]);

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
            <div>
              <h1 className="text-xl font-bold">Manual BBox Visualizer</h1>
              <p className="text-sm text-gray-400">Paste bbox coordinates to visualize on image</p>
            </div>
            {imageDimensions.width > 0 && (
              <div className="text-sm text-gray-400">
                Image: {imageDimensions.width} x {imageDimensions.height}px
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
                  <p className="text-sm text-gray-400">
                    {imageFile ? imageFile.name : 'Click to select image'}
                  </p>
                </div>
              </label>
            </div>

            {/* Add BBox Section */}
            <div className="bg-gray-800 rounded-xl p-4 border border-gray-700">
              <h2 className="text-sm font-semibold text-gray-300 mb-3 flex items-center gap-2">
                <Plus className="w-4 h-4" />
                Add BBox
              </h2>

              <div className="space-y-3">
                <div>
                  <label className="text-xs text-gray-400 block mb-1">
                    Coordinates (x,y,width,height)
                  </label>
                  <input
                    type="text"
                    value={bboxInput}
                    onChange={(e) => setBboxInput(e.target.value)}
                    placeholder="281,1156,414,23"
                    className="w-full px-3 py-2 bg-gray-900 border border-gray-600 rounded-lg text-sm focus:border-purple-500 focus:outline-none font-mono"
                    onKeyDown={(e) => e.key === 'Enter' && addBbox()}
                  />
                </div>

                <div>
                  <label className="text-xs text-gray-400 block mb-1">
                    Label (optional)
                  </label>
                  <input
                    type="text"
                    value={labelInput}
                    onChange={(e) => setLabelInput(e.target.value)}
                    placeholder="Field name"
                    className="w-full px-3 py-2 bg-gray-900 border border-gray-600 rounded-lg text-sm focus:border-purple-500 focus:outline-none"
                    onKeyDown={(e) => e.key === 'Enter' && addBbox()}
                  />
                </div>

                <button
                  onClick={addBbox}
                  disabled={!bboxInput}
                  className="w-full px-4 py-2 bg-purple-600 hover:bg-purple-700 disabled:bg-gray-600 rounded-lg font-medium transition-colors flex items-center justify-center gap-2"
                >
                  <Plus className="w-4 h-4" />
                  Add Box
                </button>
              </div>
            </div>

            {/* View Controls */}
            {imageUrl && (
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
              </div>
            )}

            {/* BBox List */}
            {bboxes.length > 0 && (
              <div className="bg-gray-800 rounded-xl p-4 border border-gray-700">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-sm font-semibold text-gray-300">
                    Boxes ({bboxes.length})
                  </h2>
                  <div className="flex gap-2">
                    <button
                      onClick={copyBboxFormat}
                      className="p-1.5 bg-gray-700 rounded hover:bg-gray-600 transition-colors"
                      title="Copy as markdown format"
                    >
                      {copied ? <Check className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4" />}
                    </button>
                    <button
                      onClick={clearAll}
                      className="p-1.5 bg-red-900/50 rounded hover:bg-red-900 transition-colors"
                      title="Clear all"
                    >
                      <Trash2 className="w-4 h-4 text-red-400" />
                    </button>
                  </div>
                </div>

                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {bboxes.map((bbox) => (
                    <div
                      key={bbox.id}
                      className={cn(
                        'flex items-center gap-2 p-2 rounded-lg transition-all cursor-pointer',
                        hoveredBbox === bbox.id ? 'bg-yellow-900/30 ring-1 ring-yellow-500' : 'bg-gray-900 hover:bg-gray-700'
                      )}
                      onMouseEnter={() => setHoveredBbox(bbox.id)}
                      onMouseLeave={() => setHoveredBbox(null)}
                    >
                      <div
                        className="w-3 h-3 rounded"
                        style={{ backgroundColor: bbox.color }}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-medium truncate">{bbox.label}</div>
                        <div className="text-xs text-gray-500 font-mono">
                          {bbox.x},{bbox.y},{bbox.width},{bbox.height}
                        </div>
                      </div>
                      <button
                        onClick={() => removeBbox(bbox.id)}
                        className="p-1 hover:bg-red-900/50 rounded transition-colors"
                      >
                        <Trash2 className="w-3 h-3 text-gray-500 hover:text-red-400" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Image Viewer */}
          <div className="lg:col-span-3">
            {!imageUrl ? (
              <div className="bg-gray-800 rounded-xl border border-gray-700 p-12 text-center">
                <Upload className="w-16 h-16 mx-auto mb-4 text-gray-600" />
                <h2 className="text-xl font-semibold text-gray-400 mb-2">No Image Selected</h2>
                <p className="text-gray-500">Upload an image and paste bbox coordinates to visualize</p>
                <p className="text-gray-600 text-sm mt-4">
                  Format: <code className="bg-gray-900 px-2 py-1 rounded">x,y,width,height</code>
                </p>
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
                      onLoad={handleImageLoad}
                    />

                    {/* BBox Overlay */}
                    {showBboxes && displayedDimensions.width > 0 && (
                      <svg
                        className="absolute top-0 left-0"
                        width={displayedDimensions.width}
                        height={displayedDimensions.height}
                        style={{ pointerEvents: 'none' }}
                      >
                        {bboxes.map((bbox) => {
                          const scaled = scaleCoordinates(bbox);
                          const isHovered = hoveredBbox === bbox.id;

                          return (
                            <g key={bbox.id}>
                              <rect
                                x={scaled.x}
                                y={scaled.y}
                                width={scaled.width}
                                height={scaled.height}
                                fill={isHovered ? 'rgba(255, 215, 0, 0.4)' : bbox.color}
                                stroke={isHovered ? 'gold' : bbox.color.replace('0.6', '1')}
                                strokeWidth={isHovered ? 3 : 2}
                              />
                              {/* Label */}
                              <text
                                x={scaled.x + 4}
                                y={scaled.y - 4}
                                fill="white"
                                fontSize="12"
                                fontWeight="bold"
                                style={{
                                  textShadow: '0 0 3px black, 0 0 3px black'
                                }}
                              >
                                {bbox.label}
                              </text>
                            </g>
                          );
                        })}
                      </svg>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Quick Reference */}
            <div className="mt-4 bg-gray-800 rounded-xl border border-gray-700 p-4">
              <h3 className="text-sm font-semibold text-gray-300 mb-2">Quick Reference</h3>
              <div className="text-xs text-gray-500 space-y-1">
                <p>• Paste bbox from markdown: <code className="bg-gray-900 px-1 rounded">281,1156,414,23</code></p>
                <p>• Press Enter to quickly add a box</p>
                <p>• Hover over boxes in the list to highlight them</p>
                <p>• Use Copy button to get markdown format: <code className="bg-gray-900 px-1 rounded">&lt;!--b:x,y,w,h--&gt;</code></p>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
