'use client';

import { useState, useEffect, useMemo } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, Loader2, AlertCircle, FileText, CheckCircle2, XCircle, ZoomIn, ZoomOut, RotateCw } from 'lucide-react';
import { PageWiseFieldCard } from '@/components/PageWiseFieldCard';
import { PageWiseMappingResponse, PageReviewData, PageWiseReviewItem, PageWiseSummary } from '@/types/review';
import { cn } from '@/lib/utils';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8001/api/v1';

export default function PageWiseReviewPage() {
  // Data state
  const [response, setResponse] = useState<PageWiseMappingResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // UI state
  const [selectedPage, setSelectedPage] = useState<string>('');
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [showPageSelector, setShowPageSelector] = useState(false);
  const [showUnmapped, setShowUnmapped] = useState(false);

  // Image viewer state
  const [imageZoom, setImageZoom] = useState(100);
  const [imageError, setImageError] = useState(false);

  // JSON input state (for demo/testing)
  const [jsonInput, setJsonInput] = useState('');

  // Get sorted page numbers
  const pageNumbers = useMemo(() => {
    if (!response?.pages) return [];
    return Object.keys(response.pages)
      .map(p => parseInt(p))
      .sort((a, b) => a - b)
      .map(p => p.toString());
  }, [response]);

  // Get current page data
  const currentPageData: PageReviewData | null = useMemo(() => {
    if (!response?.pages || !selectedPage) return null;
    return response.pages[selectedPage] || null;
  }, [response, selectedPage]);

  // Get image URL for current page
  const pageImageUrl = useMemo(() => {
    if (!response?.application_id || !selectedPage) return null;
    return `${API_BASE_URL}/review/page-image/${response.application_id}/${selectedPage}`;
  }, [response?.application_id, selectedPage]);

  // Reset image error when page changes
  useEffect(() => {
    setImageError(false);
  }, [selectedPage]);

  // Load JSON from input
  const handleLoadJson = () => {
    try {
      setError(null);
      const parsed = JSON.parse(jsonInput);
      setResponse(parsed);
      // Select first page
      const pages = Object.keys(parsed.pages || {}).sort((a, b) => parseInt(a) - parseInt(b));
      if (pages.length > 0) {
        setSelectedPage(pages[0]);
      }
    } catch (e) {
      setError('Invalid JSON format. Please paste valid PWR API response.');
    }
  };

  // Navigation
  const goToNextPage = () => {
    const idx = pageNumbers.indexOf(selectedPage);
    if (idx < pageNumbers.length - 1) {
      setSelectedPage(pageNumbers[idx + 1]);
      setSelectedItemId(null);
    }
  };

  const goToPrevPage = () => {
    const idx = pageNumbers.indexOf(selectedPage);
    if (idx > 0) {
      setSelectedPage(pageNumbers[idx - 1]);
      setSelectedItemId(null);
    }
  };

  // Update item state
  const handleApprove = (itemId: string, editedValue?: string) => {
    if (!response || !selectedPage) return;

    setResponse(prev => {
      if (!prev) return prev;
      const newPages = { ...prev.pages };
      const pageData = newPages[selectedPage];
      if (pageData) {
        newPages[selectedPage] = {
          ...pageData,
          review_items: pageData.review_items.map(item =>
            item.id === itemId
              ? { ...item, approved: true, edited_value: editedValue }
              : item
          )
        };
      }
      return { ...prev, pages: newPages };
    });
  };

  const handleReject = (itemId: string) => {
    if (!response || !selectedPage) return;

    setResponse(prev => {
      if (!prev) return prev;
      const newPages = { ...prev.pages };
      const pageData = newPages[selectedPage];
      if (pageData) {
        newPages[selectedPage] = {
          ...pageData,
          review_items: pageData.review_items.map(item =>
            item.id === itemId
              ? { ...item, approved: false }
              : item
          )
        };
      }
      return { ...prev, pages: newPages };
    });
  };

  // Calculate stats
  const stats = useMemo(() => {
    if (!currentPageData) return null;
    const items = currentPageData.review_items;
    return {
      total: items.length,
      needsReview: items.filter(i => i.review_required && i.approved === undefined).length,
      approved: items.filter(i => i.approved === true).length,
      rejected: items.filter(i => i.approved === false).length,
    };
  }, [currentPageData]);

  // If no response loaded, show JSON input
  if (!response) {
    return (
      <div className="min-h-screen bg-gray-50 p-6">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-2xl font-bold text-gray-900 mb-6">Page-Wise Review</h1>

          <div className="bg-white rounded-lg shadow-sm border p-6">
            <h2 className="text-lg font-semibold mb-4">Load PWR API Response</h2>
            <p className="text-sm text-gray-600 mb-4">
              Paste the JSON response from the <code className="bg-gray-100 px-1 rounded">/api/v1/review/page-wise-mapping</code> API:
            </p>

            <textarea
              value={jsonInput}
              onChange={(e) => setJsonInput(e.target.value)}
              placeholder='{"status": "success", "pages": {...}, ...}'
              className="w-full h-64 p-3 border rounded-md font-mono text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />

            {error && (
              <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-md flex items-center gap-2 text-red-700 text-sm">
                <AlertCircle className="w-4 h-4" />
                {error}
              </div>
            )}

            <button
              onClick={handleLoadJson}
              disabled={!jsonInput.trim()}
              className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-md font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Load & Review
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b flex-shrink-0">
        <div className="px-4 py-3 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-gray-900">Page-Wise Review</h1>
            <p className="text-sm text-gray-500">
              {response.carrier_name} | {response.application_id}
            </p>
          </div>

          {/* Page Selector */}
          <div className="flex items-center gap-2">
            <button
              onClick={goToPrevPage}
              disabled={pageNumbers.indexOf(selectedPage) === 0}
              className="p-2 rounded-md hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            <div className="relative">
              <button
                onClick={() => setShowPageSelector(!showPageSelector)}
                className="flex items-center gap-2 px-3 py-2 border rounded-md hover:bg-gray-50"
              >
                <FileText className="w-4 h-4" />
                Page {selectedPage} of {pageNumbers.length}
                <ChevronDown className="w-4 h-4" />
              </button>

              {showPageSelector && (
                <div className="absolute top-full mt-1 right-0 bg-white border rounded-lg shadow-lg max-h-64 overflow-y-auto z-20 min-w-[200px]">
                  {pageNumbers.map(pageNum => {
                    const pd = response.pages[pageNum];
                    return (
                      <button
                        key={pageNum}
                        onClick={() => {
                          setSelectedPage(pageNum);
                          setShowPageSelector(false);
                        }}
                        className={cn(
                          'w-full px-4 py-2 text-left text-sm hover:bg-gray-50 flex items-center justify-between gap-4',
                          pageNum === selectedPage && 'bg-blue-50 text-blue-700'
                        )}
                      >
                        <span>Page {pageNum}</span>
                        <span className="text-gray-500">{pd?.mapped_count || 0} fields</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <button
              onClick={goToNextPage}
              disabled={pageNumbers.indexOf(selectedPage) === pageNumbers.length - 1}
              className="p-2 rounded-md hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>

          {/* Summary Stats */}
          <div className="flex items-center gap-4 text-sm">
            <span className="text-gray-600">
              <strong>{response.summary.total_mappings}</strong> mappings
            </span>
            <span className="text-amber-600">
              <strong>{response.summary.requires_review_count}</strong> need review
            </span>
          </div>
        </div>
      </div>

      {/* Main Content - Split View */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Panel - Review Fields */}
        <div className="w-1/2 flex flex-col border-r bg-gray-50 overflow-hidden">
          {/* Page Stats */}
          {currentPageData && (
            <div className="flex-shrink-0 bg-white border-b p-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4 text-sm">
                  <span>
                    <strong>{currentPageData.ocr_fields_count}</strong> OCR
                  </span>
                  <span>
                    <strong>{currentPageData.lia_fields_count}</strong> LIA
                  </span>
                  <span className="text-blue-600">
                    <strong>{currentPageData.mapped_count}</strong> mapped
                  </span>
                </div>

                {stats && (
                  <div className="flex items-center gap-3 text-sm">
                    {stats.needsReview > 0 && (
                      <span className="flex items-center gap-1 text-amber-600">
                        <AlertCircle className="w-3 h-3" />
                        {stats.needsReview}
                      </span>
                    )}
                    {stats.approved > 0 && (
                      <span className="flex items-center gap-1 text-green-600">
                        <CheckCircle2 className="w-3 h-3" />
                        {stats.approved}
                      </span>
                    )}
                    {stats.rejected > 0 && (
                      <span className="flex items-center gap-1 text-red-600">
                        <XCircle className="w-3 h-3" />
                        {stats.rejected}
                      </span>
                    )}
                  </div>
                )}

                <button
                  onClick={() => setShowUnmapped(!showUnmapped)}
                  className="text-xs text-blue-600 hover:text-blue-800"
                >
                  {showUnmapped ? 'Hide' : 'Show'} unmapped
                </button>
              </div>
            </div>
          )}

          {/* Field Cards - Scrollable */}
          <div className="flex-1 overflow-y-auto p-4">
            {currentPageData ? (
              <div className="space-y-4">
                {/* Mapped Fields */}
                {currentPageData.review_items.map(item => (
                  <PageWiseFieldCard
                    key={item.id}
                    item={item}
                    isSelected={selectedItemId === item.id}
                    onSelect={() => setSelectedItemId(item.id)}
                    onApprove={(editedValue) => handleApprove(item.id, editedValue)}
                    onReject={() => handleReject(item.id)}
                  />
                ))}

                {/* Unmapped Fields */}
                {showUnmapped && (
                  <>
                    {currentPageData.unmapped_ocr_fields.length > 0 && (
                      <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
                        <h3 className="text-sm font-semibold text-amber-800 mb-3">
                          Unmapped OCR ({currentPageData.unmapped_ocr_fields.length})
                        </h3>
                        <div className="space-y-2">
                          {currentPageData.unmapped_ocr_fields.map((field, idx) => (
                            <div key={idx} className="p-2 bg-white rounded border border-amber-100 text-sm">
                              <div className="font-medium">{field.field_name}</div>
                              <div className="text-xs text-gray-500">{field.value || '(empty)'}</div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {currentPageData.unmapped_lia_fields.length > 0 && (
                      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                        <h3 className="text-sm font-semibold text-blue-800 mb-3">
                          Unmapped LIA ({currentPageData.unmapped_lia_fields.length})
                        </h3>
                        <div className="space-y-1">
                          {currentPageData.unmapped_lia_fields.map((field, idx) => (
                            <div key={idx} className="text-sm font-mono text-blue-700">
                              {field}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            ) : (
              <div className="text-center py-12 text-gray-500">
                No data for selected page
              </div>
            )}
          </div>
        </div>

        {/* Right Panel - PDF Image */}
        <div className="w-1/2 flex flex-col bg-gray-800 overflow-hidden">
          {/* Image Controls */}
          <div className="flex-shrink-0 bg-gray-900 px-4 py-2 flex items-center justify-between">
            <span className="text-white text-sm font-medium">
              Page {selectedPage} Image
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setImageZoom(Math.max(25, imageZoom - 25))}
                className="p-1.5 rounded hover:bg-gray-700 text-white"
                title="Zoom out"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <span className="text-white text-sm min-w-[50px] text-center">
                {imageZoom}%
              </span>
              <button
                onClick={() => setImageZoom(Math.min(200, imageZoom + 25))}
                className="p-1.5 rounded hover:bg-gray-700 text-white"
                title="Zoom in"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                onClick={() => setImageZoom(100)}
                className="p-1.5 rounded hover:bg-gray-700 text-white"
                title="Reset zoom"
              >
                <RotateCw className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Image Display */}
          <div className="flex-1 overflow-auto p-4 flex items-start justify-center">
            {pageImageUrl && !imageError ? (
              <img
                src={pageImageUrl}
                alt={`Page ${selectedPage}`}
                style={{ width: `${imageZoom}%`, maxWidth: 'none' }}
                className="shadow-lg rounded"
                onError={() => setImageError(true)}
              />
            ) : (
              <div className="text-gray-400 text-center py-12">
                <FileText className="w-12 h-12 mx-auto mb-3 opacity-50" />
                <p className="text-sm">
                  {imageError
                    ? 'Could not load page image'
                    : 'No image available for this page'
                  }
                </p>
                {imageError && pageImageUrl && (
                  <p className="text-xs mt-2 text-gray-500 break-all max-w-md">
                    URL: {pageImageUrl}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
