'use client';

import { useState, useCallback, useEffect } from 'react';
import dynamic from 'next/dynamic';
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut, Maximize2, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

// Dynamically import react-pdf components to avoid SSR issues
const Document = dynamic(
  () => import('react-pdf').then((mod) => mod.Document),
  { ssr: false, loading: () => <div className="flex items-center justify-center h-full"><Loader2 className="w-8 h-8 animate-spin text-blue-500" /></div> }
);

const Page = dynamic(
  () => import('react-pdf').then((mod) => mod.Page),
  { ssr: false }
);

interface PdfViewerProps {
  file: File | string | null;
  highlightPage?: number;
  className?: string;
}

export function PdfViewer({ file, highlightPage, className }: PdfViewerProps) {
  const [numPages, setNumPages] = useState<number>(0);
  const [pageNumber, setPageNumber] = useState<number>(1);
  const [scale, setScale] = useState<number>(1.0);
  const [loading, setLoading] = useState<boolean>(true);
  const [pdfWorkerReady, setPdfWorkerReady] = useState(false);

  // Initialize PDF.js worker on client side only
  useEffect(() => {
    const initWorker = async () => {
      const pdfjs = await import('react-pdf');
      pdfjs.pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.pdfjs.version}/build/pdf.worker.min.mjs`;
      setPdfWorkerReady(true);
    };
    initWorker();
  }, []);

  // Import styles on client side only
  useEffect(() => {
    // @ts-ignore - CSS imports don't have type declarations
    import('react-pdf/dist/Page/AnnotationLayer.css');
    // @ts-ignore - CSS imports don't have type declarations
    import('react-pdf/dist/Page/TextLayer.css');
  }, []);

  const onDocumentLoadSuccess = useCallback(({ numPages }: { numPages: number }) => {
    setNumPages(numPages);
    setLoading(false);
    if (highlightPage && highlightPage <= numPages) {
      setPageNumber(highlightPage);
    }
  }, [highlightPage]);

  const goToPage = useCallback((page: number) => {
    if (page >= 1 && page <= numPages) {
      setPageNumber(page);
    }
  }, [numPages]);

  const zoomIn = () => setScale(prev => Math.min(prev + 0.25, 3));
  const zoomOut = () => setScale(prev => Math.max(prev - 0.25, 0.5));
  const resetZoom = () => setScale(1.0);

  // Navigate to highlighted page when it changes
  useEffect(() => {
    if (highlightPage && highlightPage !== pageNumber && highlightPage <= numPages) {
      setPageNumber(highlightPage);
    }
  }, [highlightPage, pageNumber, numPages]);

  if (!file) {
    return (
      <div className={cn('flex items-center justify-center bg-gray-100 rounded-lg', className)}>
        <div className="text-center text-gray-500 p-8">
          <Maximize2 className="w-12 h-12 mx-auto mb-4 opacity-50" />
          <p>Upload a PDF to view</p>
        </div>
      </div>
    );
  }

  if (!pdfWorkerReady) {
    return (
      <div className={cn('flex items-center justify-center bg-gray-900 rounded-lg', className)}>
        <div className="text-center text-white p-8">
          <Loader2 className="w-12 h-12 mx-auto mb-4 animate-spin" />
          <p>Loading PDF viewer...</p>
        </div>
      </div>
    );
  }

  return (
    <div className={cn('flex flex-col bg-gray-900 rounded-lg overflow-hidden', className)}>
      {/* Toolbar */}
      <div className="flex items-center justify-between px-4 py-2 bg-gray-800 border-b border-gray-700">
        <div className="flex items-center gap-2">
          <button
            onClick={() => goToPage(pageNumber - 1)}
            disabled={pageNumber <= 1}
            className="p-1.5 rounded hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed text-white"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <span className="text-sm text-white min-w-[100px] text-center">
            Page {pageNumber} of {numPages || '...'}
          </span>
          <button
            onClick={() => goToPage(pageNumber + 1)}
            disabled={pageNumber >= numPages}
            className="p-1.5 rounded hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed text-white"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={zoomOut}
            disabled={scale <= 0.5}
            className="p-1.5 rounded hover:bg-gray-700 disabled:opacity-50 text-white"
          >
            <ZoomOut className="w-5 h-5" />
          </button>
          <button
            onClick={resetZoom}
            className="px-2 py-1 text-sm text-white hover:bg-gray-700 rounded"
          >
            {Math.round(scale * 100)}%
          </button>
          <button
            onClick={zoomIn}
            disabled={scale >= 3}
            className="p-1.5 rounded hover:bg-gray-700 disabled:opacity-50 text-white"
          >
            <ZoomIn className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* PDF Content */}
      <div className="flex-1 overflow-auto bg-gray-800 flex justify-center p-4">
        {loading && (
          <div className="flex items-center justify-center h-full">
            <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
          </div>
        )}
        <Document
          file={file}
          onLoadSuccess={onDocumentLoadSuccess}
          onLoadError={(error) => console.error('Error loading PDF:', error)}
          loading={null}
          className="flex justify-center"
        >
          <Page
            pageNumber={pageNumber}
            scale={scale}
            className="shadow-2xl"
            renderTextLayer={true}
            renderAnnotationLayer={true}
          />
        </Document>
      </div>

      {/* Page Thumbnails */}
      {numPages > 1 && (
        <div className="flex gap-2 p-2 bg-gray-800 border-t border-gray-700 overflow-x-auto">
          {Array.from({ length: Math.min(numPages, 10) }, (_, i) => i + 1).map((page) => (
            <button
              key={page}
              onClick={() => goToPage(page)}
              className={cn(
                'flex-shrink-0 w-10 h-10 rounded text-sm font-medium transition-colors',
                pageNumber === page
                  ? 'bg-blue-600 text-white'
                  : highlightPage === page
                  ? 'bg-amber-500 text-white'
                  : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
              )}
            >
              {page}
            </button>
          ))}
          {numPages > 10 && (
            <span className="flex items-center text-gray-400 text-sm px-2">
              +{numPages - 10} more
            </span>
          )}
        </div>
      )}
    </div>
  );
}
