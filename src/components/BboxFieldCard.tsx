'use client';

import React from 'react';
import { Check, AlertTriangle, MapPin } from 'lucide-react';

export interface BboxField {
  id: number;
  field_name: string;
  value: string | null;
  confidence: number;
  is_PII_data?: string;
  review: boolean;
  reviewedStatus: string;
  bbox?: {
    x: number;
    y: number;
    width: number;
    height: number;
    unit?: string;
  };
  section_name?: string;
  subsection_name?: string;
  page_number: number;
}

interface BboxFieldCardProps {
  field: BboxField;
  isSelected: boolean;
  onSelect: () => void;
  index: number;
}

export function BboxFieldCard({ field, isSelected, onSelect, index }: BboxFieldCardProps) {
  const hasBbox = !!field.bbox;
  const isPII = field.is_PII_data === 'true';
  const needsReview = field.review && field.reviewedStatus === 'Pending';
  const isLowConfidence = field.confidence < 70;

  return (
    <div
      data-field-id={field.id}
      className={`p-3 border rounded-lg cursor-pointer transition-all ${
        isSelected
          ? 'border-blue-500 bg-blue-50 shadow-md'
          : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
      }`}
      onClick={onSelect}
    >
      {/* Header */}
      <div className="flex items-start justify-between mb-2">
        <div className="flex items-center gap-2">
          <span className="text-xs text-gray-400">#{index + 1}</span>
          {hasBbox && (
            <MapPin className="w-3 h-3 text-green-500" title="Has bounding box" />
          )}
          {isPII && (
            <span className="px-1.5 py-0.5 text-xs bg-yellow-100 text-yellow-700 rounded">
              PII
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          {needsReview ? (
            <AlertTriangle className="w-4 h-4 text-orange-500" />
          ) : (
            <Check className="w-4 h-4 text-green-500" />
          )}
          <span
            className={`text-xs font-medium ${
              isLowConfidence ? 'text-red-500' : 'text-gray-500'
            }`}
          >
            {field.confidence}%
          </span>
        </div>
      </div>

      {/* Field Name */}
      <div className="text-sm font-medium text-gray-700 mb-1 line-clamp-2">
        {field.field_name}
      </div>

      {/* Value */}
      <div
        className={`text-sm p-2 rounded ${
          field.value ? 'bg-gray-100 text-gray-900' : 'bg-gray-50 text-gray-400 italic'
        }`}
      >
        {field.value || 'No value'}
      </div>

      {/* Section & Page Info */}
      <div className="mt-2 flex items-center justify-between text-xs text-gray-400">
        <span className="truncate max-w-[60%]" title={field.section_name}>
          {field.section_name || 'Unknown section'}
        </span>
        <span className="flex items-center gap-1">
          <span className="font-medium">Page {field.page_number}</span>
        </span>
      </div>

      {/* Bbox coordinates (when selected) */}
      {isSelected && hasBbox && (
        <div className="mt-2 pt-2 border-t border-gray-200 text-xs text-gray-500">
          <span className="font-mono">
            bbox: ({field.bbox!.x}, {field.bbox!.y}) {field.bbox!.width}x{field.bbox!.height}
          </span>
        </div>
      )}
    </div>
  );
}
