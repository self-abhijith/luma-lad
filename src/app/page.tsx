'use client';

import { useState, useCallback } from 'react';
import { Upload, FileCheck, Loader2, AlertCircle, ChevronDown, Filter, Save, RefreshCw } from 'lucide-react';
import { PdfViewer } from '@/components/PdfViewer';
import { ReviewItemCard } from '@/components/ReviewItemCard';
import { ReviewSummaryCard } from '@/components/ReviewSummaryCard';
import { prepareReview, uploadPdfAndProcess } from '@/lib/api';
import { ReviewItem, ReviewSummary, PrepareReviewResponse, UploadProcessResponse } from '@/types/review';
import { cn } from '@/lib/utils';

type ProcessingStage = 'idle' | 'uploading' | 'extracting' | 'mapping' | 'ready' | 'error';
type FilterType = 'all' | 'pending' | 'approved' | 'rejected' | 'high' | 'medium' | 'low';

export default function ReviewPage() {
  // File state
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);

  // Processing state
  const [stage, setStage] = useState<ProcessingStage>('idle');
  const [stageMessage, setStageMessage] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  // Review data state
  const [reviewData, setReviewData] = useState<PrepareReviewResponse | null>(null);
  const [reviewItems, setReviewItems] = useState<ReviewItem[]>([]);
  const [summary, setSummary] = useState<ReviewSummary | null>(null);

  // UI state
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [highlightPage, setHighlightPage] = useState<number | undefined>(undefined);
  const [filterType, setFilterType] = useState<FilterType>('all');
  const [showFilterMenu, setShowFilterMenu] = useState(false);

  // Calculate review counts
  const reviewedCount = reviewItems.filter(item => item.approved !== undefined).length;
  const approvedCount = reviewItems.filter(item => item.approved === true).length;
  const rejectedCount = reviewItems.filter(item => item.approved === false).length;

  // Handle file upload
  const handleFileChange = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Reset state
    setError(null);
    setPdfFile(file);
    setPdfUrl(URL.createObjectURL(file));
    setReviewData(null);
    setReviewItems([]);
    setSummary(null);
    setSelectedItemId(null);

    try {
      // Stage 1: Upload PDF
      setStage('uploading');
      setStageMessage('Uploading PDF document...');

      const uploadResult: UploadProcessResponse = await uploadPdfAndProcess(file, 'reviewer');

      // Stage 2: Extract OCR data
      setStage('extracting');
      setStageMessage('Extracting text from document...');

      // Wait a moment for visual feedback
      await new Promise(resolve => setTimeout(resolve, 500));

      // Stage 3: Run GLP mapping
      setStage('mapping');
      setStageMessage('Mapping fields to schema and preparing review...');

      // Prepare review request using the extracted JSON data
      // MP-U returns data in 'data' field, with metadata nested inside
      const extractedData = uploadResult.data || {};
      const metadata = extractedData.metadata || {};

      const reviewRequest = {
        input_json_data: extractedData,
        username: 'reviewer',
        carrier_name: metadata.carrierName || 'Unknown',
        product_type: metadata.productName,
        application_id: uploadResult.application_id,
        confidence_threshold: 90,
      };

      const response = await prepareReview(reviewRequest);

      // Stage 4: Ready for review
      setReviewData(response);
      setReviewItems(response.review_items);
      setSummary(response.summary);
      setStage('ready');
      setStageMessage('');

      // Select first item if available
      if (response.review_items.length > 0) {
        setSelectedItemId(response.review_items[0].id);
        const firstPageNumber = response.review_items[0].ocr_field.page_numbers[0];
        if (firstPageNumber) {
          setHighlightPage(firstPageNumber);
        }
      }
    } catch (err) {
      setStage('error');
      setError(err instanceof Error ? err.message : 'An unexpected error occurred');
    }
  }, []);

  // Handle item selection
  const handleSelectItem = useCallback((item: ReviewItem) => {
    setSelectedItemId(item.id);
    const pageNumber = item.ocr_field.page_numbers[0];
    if (pageNumber) {
      setHighlightPage(pageNumber);
    }
  }, []);

  // Handle approve
  const handleApprove = useCallback((itemId: string, editedValue?: string) => {
    setReviewItems(prev => prev.map(item => {
      if (item.id === itemId) {
        return {
          ...item,
          approved: true,
          edited_value: editedValue,
        };
      }
      return item;
    }));
  }, []);

  // Handle reject
  const handleReject = useCallback((itemId: string) => {
    setReviewItems(prev => prev.map(item => {
      if (item.id === itemId) {
        return {
          ...item,
          approved: false,
        };
      }
      return item;
    }));
  }, []);

  // Filter items
  const filteredItems = reviewItems.filter(item => {
    switch (filterType) {
      case 'pending':
        return item.approved === undefined;
      case 'approved':
        return item.approved === true;
      case 'rejected':
        return item.approved === false;
      case 'high':
        return item.priority === 'high';
      case 'medium':
        return item.priority === 'medium';
      case 'low':
        return item.priority === 'low';
      default:
        return true;
    }
  });

  // Handle save
  const handleSave = useCallback(() => {
    // TODO: Implement save functionality to backend
    console.log('Saving review data:', reviewItems);
    alert('Review saved successfully!');
  }, [reviewItems]);

  // Reset review
  const handleReset = useCallback(() => {
    setPdfFile(null);
    setPdfUrl(null);
    setStage('idle');
    setStageMessage('');
    setError(null);
    setReviewData(null);
    setReviewItems([]);
    setSummary(null);
    setSelectedItemId(null);
    setHighlightPage(undefined);
  }, []);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-50">
        <div className="max-w-screen-2xl mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-gradient-to-br from-blue-600 to-indigo-600 rounded-lg flex items-center justify-center">
                <FileCheck className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-gray-900">Luma Application Review</h1>
                <p className="text-sm text-gray-500">Intelligent field mapping review</p>
              </div>
            </div>

            {stage === 'ready' && (
              <div className="flex items-center gap-3">
                <button
                  onClick={handleReset}
                  className="flex items-center gap-2 px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
                >
                  <RefreshCw className="w-4 h-4" />
                  New Review
                </button>
                <button
                  onClick={handleSave}
                  className="flex items-center gap-2 px-4 py-2 text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors"
                >
                  <Save className="w-4 h-4" />
                  Save Review
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-screen-2xl mx-auto px-4 py-6">
        {/* Upload State */}
        {stage === 'idle' && (
          <div className="flex items-center justify-center min-h-[600px]">
            <label className="cursor-pointer group">
              <input
                type="file"
                accept=".pdf"
                onChange={handleFileChange}
                className="hidden"
              />
              <div className="border-2 border-dashed border-gray-300 rounded-2xl p-12 text-center hover:border-blue-500 hover:bg-blue-50 transition-all duration-300 group-hover:scale-[1.02]">
                <div className="w-20 h-20 mx-auto mb-6 bg-gradient-to-br from-blue-100 to-indigo-100 rounded-2xl flex items-center justify-center group-hover:from-blue-200 group-hover:to-indigo-200 transition-colors">
                  <Upload className="w-10 h-10 text-blue-600" />
                </div>
                <h2 className="text-2xl font-semibold text-gray-900 mb-2">
                  Upload Insurance Application
                </h2>
                <p className="text-gray-500 mb-4 max-w-md">
                  Drop your PDF here or click to browse. Our AI will extract and map fields automatically.
                </p>
                <div className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium">
                  Select PDF File
                </div>
              </div>
            </label>
          </div>
        )}

        {/* Processing State */}
        {['uploading', 'extracting', 'mapping'].includes(stage) && (
          <div className="flex items-center justify-center min-h-[600px]">
            <div className="text-center">
              <div className="w-20 h-20 mx-auto mb-6 bg-gradient-to-br from-blue-100 to-indigo-100 rounded-2xl flex items-center justify-center">
                <Loader2 className="w-10 h-10 text-blue-600 animate-spin" />
              </div>
              <h2 className="text-2xl font-semibold text-gray-900 mb-2">
                Processing Document
              </h2>
              <p className="text-gray-500 mb-6">{stageMessage}</p>

              {/* Progress Steps */}
              <div className="flex items-center justify-center gap-4">
                <div className={cn(
                  'flex items-center gap-2 px-3 py-1.5 rounded-full text-sm',
                  stage === 'uploading' ? 'bg-blue-100 text-blue-800' :
                  ['extracting', 'mapping'].includes(stage) ? 'bg-green-100 text-green-800' :
                  'bg-gray-100 text-gray-500'
                )}>
                  <div className={cn(
                    'w-2 h-2 rounded-full',
                    stage === 'uploading' ? 'bg-blue-500 animate-pulse' :
                    ['extracting', 'mapping'].includes(stage) ? 'bg-green-500' :
                    'bg-gray-300'
                  )} />
                  Upload
                </div>
                <div className={cn(
                  'flex items-center gap-2 px-3 py-1.5 rounded-full text-sm',
                  stage === 'extracting' ? 'bg-blue-100 text-blue-800' :
                  stage === 'mapping' ? 'bg-green-100 text-green-800' :
                  'bg-gray-100 text-gray-500'
                )}>
                  <div className={cn(
                    'w-2 h-2 rounded-full',
                    stage === 'extracting' ? 'bg-blue-500 animate-pulse' :
                    stage === 'mapping' ? 'bg-green-500' :
                    'bg-gray-300'
                  )} />
                  Extract
                </div>
                <div className={cn(
                  'flex items-center gap-2 px-3 py-1.5 rounded-full text-sm',
                  stage === 'mapping' ? 'bg-blue-100 text-blue-800' :
                  'bg-gray-100 text-gray-500'
                )}>
                  <div className={cn(
                    'w-2 h-2 rounded-full',
                    stage === 'mapping' ? 'bg-blue-500 animate-pulse' : 'bg-gray-300'
                  )} />
                  Map Fields
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Error State */}
        {stage === 'error' && (
          <div className="flex items-center justify-center min-h-[600px]">
            <div className="text-center max-w-md">
              <div className="w-20 h-20 mx-auto mb-6 bg-red-100 rounded-2xl flex items-center justify-center">
                <AlertCircle className="w-10 h-10 text-red-600" />
              </div>
              <h2 className="text-2xl font-semibold text-gray-900 mb-2">
                Processing Error
              </h2>
              <p className="text-gray-500 mb-6">{error}</p>
              <button
                onClick={handleReset}
                className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors"
              >
                <RefreshCw className="w-4 h-4" />
                Try Again
              </button>
            </div>
          </div>
        )}

        {/* Review State */}
        {stage === 'ready' && summary && (
          <div className="space-y-6">
            {/* Summary Card */}
            <ReviewSummaryCard
              summary={summary}
              reviewedCount={reviewedCount}
              approvedCount={approvedCount}
              rejectedCount={rejectedCount}
            />

            {/* Main Review Area */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Left: PDF Viewer */}
              <div className="lg:sticky lg:top-24 lg:h-[calc(100vh-150px)]">
                <PdfViewer
                  file={pdfUrl}
                  highlightPage={highlightPage}
                  className="h-full"
                />
              </div>

              {/* Right: Review Items */}
              <div className="space-y-4">
                {/* Filter Bar */}
                <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-gray-700">
                        Showing {filteredItems.length} of {reviewItems.length} items
                      </span>
                    </div>

                    <div className="relative">
                      <button
                        onClick={() => setShowFilterMenu(!showFilterMenu)}
                        className="flex items-center gap-2 px-3 py-1.5 text-sm bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
                      >
                        <Filter className="w-4 h-4" />
                        Filter: {filterType.charAt(0).toUpperCase() + filterType.slice(1)}
                        <ChevronDown className="w-4 h-4" />
                      </button>

                      {showFilterMenu && (
                        <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg border border-gray-200 py-1 z-10">
                          {(['all', 'pending', 'approved', 'rejected', 'high', 'medium', 'low'] as FilterType[]).map(filter => (
                            <button
                              key={filter}
                              onClick={() => {
                                setFilterType(filter);
                                setShowFilterMenu(false);
                              }}
                              className={cn(
                                'w-full px-4 py-2 text-left text-sm hover:bg-gray-50',
                                filterType === filter && 'bg-blue-50 text-blue-700'
                              )}
                            >
                              {filter.charAt(0).toUpperCase() + filter.slice(1)}
                              {filter === 'high' && ' Priority'}
                              {filter === 'medium' && ' Priority'}
                              {filter === 'low' && ' Priority'}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Review Items List */}
                <div className="space-y-3">
                  {filteredItems.map(item => (
                    <ReviewItemCard
                      key={item.id}
                      item={item}
                      isSelected={selectedItemId === item.id}
                      onSelect={() => handleSelectItem(item)}
                      onApprove={(editedValue) => handleApprove(item.id, editedValue)}
                      onReject={() => handleReject(item.id)}
                    />
                  ))}

                  {filteredItems.length === 0 && (
                    <div className="text-center py-12 bg-white rounded-lg border border-gray-200">
                      <p className="text-gray-500">No items match the current filter.</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
