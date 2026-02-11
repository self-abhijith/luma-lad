'use client';

import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { ChevronLeft, ChevronRight, Upload, FileJson, FolderOpen, Filter, Search } from 'lucide-react';
import { BboxFieldCard, BboxField } from '@/components/BboxFieldCard';
import { BboxOverlay } from '@/components/BboxOverlay';
import { getLocalImageUrl } from '@/lib/api';

// LocalStorage key for persisting state
const STORAGE_KEY = 'bbox-review-state';

interface AmalgamatedJSON {
  status: string;
  metadata: {
    application_id: string;
    total_pages: number;
    carrierName?: string;
    productName?: string;
    [key: string]: unknown;
  };
  pages: {
    [pageNum: string]: {
      sections: Array<{
        name: string;
        subsections: Array<{
          name: string;
          fields: Array<{
            id: number;
            field_name: string;
            value: string | null;
            confidence: number;
            is_PII_data?: string;
            is_PHI_data?: string;
            review: boolean;
            reviewedBy?: string | null;
            reviewedStatus: string;
            bbox?: {
              x: number;
              y: number;
              width: number;
              height: number;
              unit?: string;
            };
            lia_mapped_fields?: string[];
          }>;
        }>;
      }>;
    };
  };
}

export default function BboxReviewPage() {
  // Track if initial load from localStorage is complete
  const [isHydrated, setIsHydrated] = useState(false);

  // Input states
  const [jsonInput, setJsonInput] = useState('');
  const [folderPath, setFolderPath] = useState('');

  // Loaded data states
  const [jsonData, setJsonData] = useState<AmalgamatedJSON | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Navigation states
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedFieldId, setSelectedFieldId] = useState<number | null>(null);

  // Filter states
  const [filterBboxOnly, setFilterBboxOnly] = useState(false);
  const [filterNeedsReview, setFilterNeedsReview] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Load state from localStorage on mount
  useEffect(() => {
    try {
      const savedState = localStorage.getItem(STORAGE_KEY);
      if (savedState) {
        const parsed = JSON.parse(savedState);
        if (parsed.jsonData) setJsonData(parsed.jsonData);
        if (parsed.folderPath) setFolderPath(parsed.folderPath);
        if (parsed.currentPage) setCurrentPage(parsed.currentPage);
        if (parsed.selectedFieldId !== undefined) setSelectedFieldId(parsed.selectedFieldId);
        if (parsed.filterBboxOnly !== undefined) setFilterBboxOnly(parsed.filterBboxOnly);
        if (parsed.filterNeedsReview !== undefined) setFilterNeedsReview(parsed.filterNeedsReview);
        if (parsed.searchQuery !== undefined) setSearchQuery(parsed.searchQuery);
      }
    } catch (e) {
      console.error('Failed to load state from localStorage:', e);
    }
    setIsHydrated(true);
  }, []);

  // Save state to localStorage whenever it changes
  useEffect(() => {
    if (!isHydrated) return; // Don't save until initial load is complete

    try {
      const stateToSave = {
        jsonData,
        folderPath,
        currentPage,
        selectedFieldId,
        filterBboxOnly,
        filterNeedsReview,
        searchQuery,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(stateToSave));
    } catch (e) {
      console.error('Failed to save state to localStorage:', e);
    }
  }, [isHydrated, jsonData, folderPath, currentPage, selectedFieldId, filterBboxOnly, filterNeedsReview, searchQuery]);

  // Parse JSON and extract all fields with page numbers
  // Assign globally unique IDs since the JSON field.id values can repeat across subsections
  const allFields = useMemo<BboxField[]>(() => {
    if (!jsonData?.pages) return [];

    const fields: BboxField[] = [];
    let uniqueId = 0;

    Object.entries(jsonData.pages).forEach(([pageNum, pageData]) => {
      pageData.sections?.forEach((section) => {
        section.subsections?.forEach((subsection) => {
          subsection.fields?.forEach((field) => {
            fields.push({
              ...field,
              id: uniqueId++,
              section_name: section.name,
              subsection_name: subsection.name,
              page_number: parseInt(pageNum, 10),
            });
          });
        });
      });
    });

    return fields;
  }, [jsonData]);

  // Filter fields based on current page and filters
  const filteredFields = useMemo(() => {
    return allFields.filter((field) => {
      // Page filter
      if (field.page_number !== currentPage) return false;

      // Bbox filter
      if (filterBboxOnly && !field.bbox) return false;

      // Review filter
      if (filterNeedsReview && field.reviewedStatus !== 'Pending') return false;

      // Search filter
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        const matchesName = field.field_name.toLowerCase().includes(query);
        const matchesValue = field.value?.toLowerCase().includes(query);
        if (!matchesName && !matchesValue) return false;
      }

      return true;
    });
  }, [allFields, currentPage, filterBboxOnly, filterNeedsReview, searchQuery]);

  // Get bbox for selected field only (single highlight, no clutter)
  const currentPageBboxes = useMemo(() => {
    if (selectedFieldId == null) return [];
    const selectedOnPage = allFields.find(
      (field) => field.id === selectedFieldId && field.page_number === currentPage && field.bbox
    );
    if (!selectedOnPage) return [];
    return [{
      bbox: selectedOnPage.bbox!,
      isSelected: true,
      id: selectedOnPage.id,
      fieldName: selectedOnPage.field_name,
    }];
  }, [allFields, currentPage, selectedFieldId]);

  // Get selected field
  const selectedField = useMemo(() => {
    return allFields.find((f) => f.id === selectedFieldId) || null;
  }, [allFields, selectedFieldId]);

  // Total pages
  const totalPages = jsonData?.metadata?.total_pages ||
    (jsonData?.pages ? Math.max(...Object.keys(jsonData.pages).map(Number)) : 1);

  // Stats
  const stats = useMemo(() => {
    const total = allFields.length;
    const withBbox = allFields.filter((f) => f.bbox).length;
    const needsReview = allFields.filter((f) => f.reviewedStatus === 'Pending').length;
    const pageFields = filteredFields.length;
    return { total, withBbox, needsReview, pageFields };
  }, [allFields, filteredFields]);

  // Handle JSON load
  const handleLoadJson = useCallback(() => {
    setLoadError(null);
    setSelectedFieldId(null);

    if (!jsonInput.trim()) {
      setLoadError('Please paste JSON data');
      return;
    }

    try {
      let parsed = JSON.parse(jsonInput);

      // Normalize: if pages is nested inside json_data (COMB API format), unwrap it
      if (!parsed.pages && parsed.json_data?.pages) {
        parsed = parsed.json_data;
      }

      if (!parsed.pages) {
        setLoadError('Invalid JSON format: missing "pages" field');
        return;
      }

      const amalgamatedJson = parsed as AmalgamatedJSON;
      setJsonData(amalgamatedJson);
      setCurrentPage(1);

      // Auto-fill folder path if application_id is present
      if (amalgamatedJson.metadata?.application_id && !folderPath) {
        const suggestedPath = `/Users/abhijithgirin/WISDOM/luma/luma-lia/data/annuity_handwritten_application_processing/${amalgamatedJson.metadata.application_id}`;
        setFolderPath(suggestedPath);
      }
    } catch (e) {
      setLoadError(`JSON parse error: ${e instanceof Error ? e.message : 'Unknown error'}`);
    }
  }, [jsonInput, folderPath]);

  // Handle field selection
  const handleSelectField = useCallback((field: BboxField) => {
    setSelectedFieldId(field.id);
    // Auto-navigate to field's page
    if (field.page_number !== currentPage) {
      setCurrentPage(field.page_number);
    }
  }, [currentPage]);

  // Handle bbox click from overlay
  const handleBboxClick = useCallback((fieldId: number) => {
    setSelectedFieldId(fieldId);
  }, []);

  // Navigation handlers
  const handlePrevPage = () => setCurrentPage((p) => Math.max(1, p - 1));
  const handleNextPage = () => setCurrentPage((p) => Math.min(totalPages, p + 1));

  // Move to next field in the filtered list
  const moveToNextField = useCallback(() => {
    if (!selectedFieldId || filteredFields.length === 0) return;

    const currentIndex = filteredFields.findIndex((f) => f.id === selectedFieldId);
    if (currentIndex === -1) {
      // If current selection not in filtered list, select first
      handleSelectField(filteredFields[0]);
    } else if (currentIndex < filteredFields.length - 1) {
      // Move to next field
      handleSelectField(filteredFields[currentIndex + 1]);
    } else {
      // At end of current page's fields - move to next page if available
      if (currentPage < totalPages) {
        setCurrentPage(currentPage + 1);
        // Selection will reset when new page loads, user can press Enter again
      }
    }
  }, [selectedFieldId, filteredFields, currentPage, totalPages, handleSelectField]);

  // Move to previous field in the filtered list
  const moveToPrevField = useCallback(() => {
    if (!selectedFieldId || filteredFields.length === 0) return;

    const currentIndex = filteredFields.findIndex((f) => f.id === selectedFieldId);
    if (currentIndex === -1) {
      // If current selection not in filtered list, select last
      handleSelectField(filteredFields[filteredFields.length - 1]);
    } else if (currentIndex > 0) {
      // Move to previous field
      handleSelectField(filteredFields[currentIndex - 1]);
    } else {
      // At start of current page's fields - move to prev page if available
      if (currentPage > 1) {
        setCurrentPage(currentPage - 1);
      }
    }
  }, [selectedFieldId, filteredFields, currentPage, handleSelectField]);

  // Keyboard navigation - Enter to move to next field, Shift+Enter for previous
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't trigger when typing in input fields
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }

      if (e.key === 'Enter') {
        e.preventDefault();
        if (e.shiftKey) {
          moveToPrevField();
        } else {
          moveToNextField();
        }
      } else if (e.key === 'ArrowDown' && !e.shiftKey) {
        e.preventDefault();
        moveToNextField();
      } else if (e.key === 'ArrowUp' && !e.shiftKey) {
        e.preventDefault();
        moveToPrevField();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [moveToNextField, moveToPrevField]);

  // Auto-scroll selected field card into view
  useEffect(() => {
    if (selectedFieldId == null) return;
    const el = document.querySelector(`[data-field-id="${selectedFieldId}"]`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [selectedFieldId]);

  // Image URL for current page
  const imageUrl = folderPath ? getLocalImageUrl(folderPath, currentPage) : '';

  return (
    <div className="h-screen flex flex-col bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b px-4 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-semibold text-gray-800">BBox Review</h1>
            {jsonData?.metadata && (
              <div className="flex items-center gap-2 text-sm text-gray-500">
                <span className="px-2 py-0.5 bg-gray-100 rounded">
                  {jsonData.metadata.carrierName || 'Unknown Carrier'}
                </span>
                <span className="px-2 py-0.5 bg-gray-100 rounded">
                  {jsonData.metadata.productName || 'Unknown Product'}
                </span>
              </div>
            )}
          </div>
          {jsonData && (
            <div className="flex items-center gap-4 text-sm text-gray-600">
              <span>{stats.total} fields</span>
              <span className="text-green-600">{stats.withBbox} with bbox</span>
              <span className="text-orange-600">{stats.needsReview} to review</span>
            </div>
          )}
        </div>
      </header>

      {/* Input Section (collapsible when data loaded) */}
      {!jsonData && (
        <div className="bg-white border-b p-4">
          <div className="grid grid-cols-2 gap-4">
            {/* JSON Input */}
            <div>
              <label className="flex items-center gap-2 text-sm font-medium text-gray-700 mb-2">
                <FileJson className="w-4 h-4" />
                Amalgamated JSON
              </label>
              <textarea
                value={jsonInput}
                onChange={(e) => setJsonInput(e.target.value)}
                placeholder="Paste amalgamated JSON here..."
                className="w-full h-32 p-3 text-sm font-mono border rounded-lg resize-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>

            {/* Folder Path Input */}
            <div>
              <label className="flex items-center gap-2 text-sm font-medium text-gray-700 mb-2">
                <FolderOpen className="w-4 h-4" />
                PDF Images Folder Path
              </label>
              <input
                type="text"
                value={folderPath}
                onChange={(e) => setFolderPath(e.target.value)}
                placeholder="/Users/.../data/annuity_handwritten_application_processing/{application_id}"
                className="w-full p-3 text-sm font-mono border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
              <p className="text-xs text-gray-500 mt-1">
                Path to folder containing page_001.jpg, page_002.jpg, etc.
              </p>
            </div>
          </div>

          {/* Load Button & Error */}
          <div className="flex items-center gap-4 mt-4">
            <button
              onClick={handleLoadJson}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              <Upload className="w-4 h-4" />
              Load & Visualize
            </button>
            {loadError && (
              <span className="text-sm text-red-600">{loadError}</span>
            )}
          </div>
        </div>
      )}

      {/* Main Content */}
      {jsonData && (
        <div className="flex-1 flex overflow-hidden">
          {/* Left Panel: Fields List */}
          <div className="w-[400px] border-r bg-white flex flex-col">
            {/* Filters */}
            <div className="p-3 border-b space-y-2">
              {/* Search */}
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search fields..."
                  className="w-full pl-9 pr-3 py-2 text-sm border rounded-lg"
                />
              </div>

              {/* Filter toggles */}
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-1.5 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={filterBboxOnly}
                    onChange={(e) => setFilterBboxOnly(e.target.checked)}
                    className="rounded border-gray-300"
                  />
                  <Filter className="w-3 h-3 text-green-600" />
                  Has bbox
                </label>
                <label className="flex items-center gap-1.5 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={filterNeedsReview}
                    onChange={(e) => setFilterNeedsReview(e.target.checked)}
                    className="rounded border-gray-300"
                  />
                  <Filter className="w-3 h-3 text-orange-600" />
                  Needs review
                </label>
              </div>

              {/* Page info */}
              <div className="flex items-center justify-between text-sm text-gray-600">
                <span>Page {currentPage} / {totalPages}</span>
                <span>{stats.pageFields} fields on this page</span>
              </div>
            </div>

            {/* Fields List */}
            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {filteredFields.length === 0 ? (
                <div className="text-center text-gray-400 py-8">
                  No fields match the current filters
                </div>
              ) : (
                filteredFields.map((field, index) => (
                  <BboxFieldCard
                    key={field.id}
                    field={field}
                    isSelected={field.id === selectedFieldId}
                    onSelect={() => handleSelectField(field)}
                    index={index}
                  />
                ))
              )}
            </div>

            {/* Page Navigation */}
            <div className="p-3 border-t flex items-center justify-between">
              <button
                onClick={handlePrevPage}
                disabled={currentPage <= 1}
                className="flex items-center gap-1 px-3 py-1.5 text-sm border rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
              >
                <ChevronLeft className="w-4 h-4" />
                Prev
              </button>
              <select
                value={currentPage}
                onChange={(e) => setCurrentPage(parseInt(e.target.value, 10))}
                className="px-3 py-1.5 text-sm border rounded-lg"
              >
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                  <option key={page} value={page}>
                    Page {page}
                  </option>
                ))}
              </select>
              <button
                onClick={handleNextPage}
                disabled={currentPage >= totalPages}
                className="flex items-center gap-1 px-3 py-1.5 text-sm border rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
              >
                Next
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Right Panel: Image with BBox Overlay */}
          <div className="flex-1 flex flex-col">
            {imageUrl ? (
              <BboxOverlay
                imageUrl={imageUrl}
                bboxes={currentPageBboxes}
                onBboxClick={handleBboxClick}
              />
            ) : (
              <div className="flex-1 flex items-center justify-center text-gray-400">
                <div className="text-center">
                  <FolderOpen className="w-12 h-12 mx-auto mb-2 opacity-50" />
                  <p>Enter folder path to load page images</p>
                </div>
              </div>
            )}

            {/* Selected Field Info */}
            {selectedField && (
              <div className="p-3 border-t bg-blue-50">
                <div className="text-sm">
                  <span className="font-medium text-blue-800">Selected: </span>
                  <span className="text-blue-600">{selectedField.field_name}</span>
                  {selectedField.value && (
                    <span className="text-gray-600"> = "{selectedField.value}"</span>
                  )}
                  {selectedField.bbox && (
                    <span className="ml-2 text-xs text-gray-500 font-mono">
                      bbox: ({selectedField.bbox.x}, {selectedField.bbox.y})
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Reset Button (when data loaded) */}
      {jsonData && (
        <div className="absolute top-3 right-4 flex items-center gap-2">
          <button
            onClick={() => {
              setJsonData(null);
              setSelectedFieldId(null);
              setCurrentPage(1);
              setFilterBboxOnly(false);
              setFilterNeedsReview(false);
              setSearchQuery('');
              setFolderPath('');
              localStorage.removeItem(STORAGE_KEY);
            }}
            className="text-sm text-red-500 hover:text-red-700"
          >
            Clear All
          </button>
          <span className="text-gray-300">|</span>
          <button
            onClick={() => {
              setJsonData(null);
              setSelectedFieldId(null);
              setCurrentPage(1);
            }}
            className="text-sm text-gray-500 hover:text-gray-700"
          >
            Load New JSON
          </button>
        </div>
      )}

      {/* Keyboard shortcuts hint */}
      {jsonData && (
        <div className="absolute bottom-3 right-4 text-xs text-gray-400">
          <span className="px-1.5 py-0.5 bg-gray-100 rounded mr-1">Enter</span> next field
          <span className="mx-2">·</span>
          <span className="px-1.5 py-0.5 bg-gray-100 rounded mr-1">Shift+Enter</span> prev field
          <span className="mx-2">·</span>
          <span className="px-1.5 py-0.5 bg-gray-100 rounded mr-1">↑↓</span> navigate
        </div>
      )}
    </div>
  );
}
