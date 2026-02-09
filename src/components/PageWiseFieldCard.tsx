'use client';

import { useState } from 'react';
import { Check, X, Edit3, ArrowRight, AlertCircle, Shield, Info } from 'lucide-react';
import { PageWiseReviewItem } from '@/types/review';
import { cn, formatConfidence, formatReviewReason } from '@/lib/utils';

interface PageWiseFieldCardProps {
  item: PageWiseReviewItem;
  isSelected: boolean;
  onSelect: () => void;
  onApprove?: (editedValue?: string) => void;
  onReject?: () => void;
}

function getPriorityColorFromString(priority: string): string {
  const p = priority.toLowerCase();
  switch (p) {
    case 'high':
      return 'bg-red-100 text-red-800 border-red-200';
    case 'medium':
      return 'bg-amber-100 text-amber-800 border-amber-200';
    case 'low':
      return 'bg-green-100 text-green-800 border-green-200';
    default:
      return 'bg-gray-100 text-gray-800 border-gray-200';
  }
}

function getConfidenceColor(confidence: number): string {
  if (confidence >= 0.9) return 'bg-green-100 text-green-800';
  if (confidence >= 0.7) return 'bg-amber-100 text-amber-800';
  return 'bg-red-100 text-red-800';
}

export function PageWiseFieldCard({
  item,
  isSelected,
  onSelect,
  onApprove,
  onReject,
}: PageWiseFieldCardProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editedValue, setEditedValue] = useState(item.lia_mapped_value || '');
  const [showDescription, setShowDescription] = useState(false);

  const handleApprove = () => {
    if (isEditing && editedValue !== item.lia_mapped_value && onApprove) {
      onApprove(editedValue);
    } else if (onApprove) {
      onApprove();
    }
    setIsEditing(false);
  };

  return (
    <div
      onClick={onSelect}
      className={cn(
        'border rounded-lg p-4 cursor-pointer transition-all duration-200',
        isSelected
          ? 'border-blue-500 bg-blue-50 shadow-md ring-2 ring-blue-200'
          : 'border-gray-200 hover:border-gray-300 hover:shadow-sm bg-white',
        item.approved === true && 'border-green-300 bg-green-50',
        item.approved === false && 'border-red-300 bg-red-50'
      )}
    >
      {/* Header */}
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-2">
          <span
            className={cn(
              'px-2 py-0.5 text-xs font-semibold rounded-full uppercase',
              getPriorityColorFromString(item.priority)
            )}
          >
            {item.priority}
          </span>
          {item.lia_required && (
            <span className="px-2 py-0.5 text-xs font-medium rounded-full bg-purple-100 text-purple-800">
              Required
            </span>
          )}
        </div>
        <span
          className={cn(
            'text-xs font-medium px-2 py-0.5 rounded',
            getConfidenceColor(item.mapping_confidence)
          )}
        >
          {Math.round(item.mapping_confidence * 100)}% match
        </span>
      </div>

      {/* OCR → LIA Mapping */}
      <div className="mb-3 flex items-center gap-2">
        <div className="flex-1 p-2 bg-gray-50 rounded border border-gray-200">
          <div className="text-xs text-gray-500 mb-0.5">OCR Field</div>
          <div className="text-sm font-medium text-gray-900">{item.ocr_field_name}</div>
          <div className="text-xs text-gray-500 mt-0.5">
            {item.ocr_section}
            {item.ocr_subsection && ` > ${item.ocr_subsection}`}
          </div>
        </div>
        <ArrowRight className="w-5 h-5 text-blue-500 flex-shrink-0" />
        <div className="flex-1 p-2 bg-blue-50 rounded border border-blue-200">
          <div className="text-xs text-blue-600 mb-0.5">LIA Field</div>
          <div className="text-sm font-medium text-blue-900">{item.lia_field_path}</div>
          <div className="text-xs text-blue-600 mt-0.5">{item.lia_field_type}</div>
        </div>
      </div>

      {/* Values Comparison */}
      <div className="mb-3 grid grid-cols-2 gap-2">
        <div className="p-2 bg-gray-50 rounded">
          <div className="text-xs text-gray-500 mb-1 flex items-center gap-1">
            OCR Value
            <span className={cn(
              'px-1 py-0.5 rounded text-[10px]',
              item.ocr_confidence >= 90
                ? 'bg-green-100 text-green-700'
                : item.ocr_confidence >= 70
                ? 'bg-amber-100 text-amber-700'
                : 'bg-red-100 text-red-700'
            )}>
              {formatConfidence(item.ocr_confidence)}
            </span>
          </div>
          <div className="text-sm font-mono break-all">
            {item.ocr_value || <span className="text-gray-400 italic">Empty</span>}
          </div>
        </div>
        <div className="p-2 bg-blue-50 rounded">
          <div className="text-xs text-blue-600 mb-1">LIA Value</div>
          {isEditing ? (
            <input
              type="text"
              value={editedValue}
              onChange={(e) => setEditedValue(e.target.value)}
              onClick={(e) => e.stopPropagation()}
              className="w-full px-2 py-1 border border-blue-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              autoFocus
            />
          ) : (
            <div className="text-sm font-mono break-all">
              {item.lia_mapped_value || <span className="text-gray-400 italic">Empty</span>}
            </div>
          )}
        </div>
      </div>

      {/* LIA Description (collapsible) */}
      {item.lia_description && (
        <div className="mb-3">
          <button
            onClick={(e) => {
              e.stopPropagation();
              setShowDescription(!showDescription);
            }}
            className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800"
          >
            <Info className="w-3 h-3" />
            {showDescription ? 'Hide description' : 'Show description'}
          </button>
          {showDescription && (
            <div className="mt-1 p-2 bg-blue-50 rounded text-xs text-blue-800 border border-blue-100">
              {item.lia_description}
            </div>
          )}
        </div>
      )}

      {/* Mapping Reasoning */}
      {item.mapping_reasoning && (
        <div className="mb-3 text-xs text-gray-600 italic">
          "{item.mapping_reasoning}"
        </div>
      )}

      {/* Review Reasons */}
      {item.review_reasons.length > 0 && (
        <div className="flex flex-wrap gap-1 mb-3">
          {item.review_reasons.map((reason, idx) => (
            <span
              key={idx}
              className="inline-flex items-center gap-1 px-2 py-0.5 text-xs bg-amber-50 text-amber-800 rounded border border-amber-200"
            >
              <AlertCircle className="w-3 h-3" />
              {reason}
            </span>
          ))}
        </div>
      )}

      {/* Action Buttons */}
      {item.review_required && item.approved === undefined && onApprove && onReject && (
        <div className="flex gap-2 mt-3 pt-3 border-t border-gray-100">
          {isEditing ? (
            <>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleApprove();
                }}
                className="flex-1 flex items-center justify-center gap-1 px-3 py-2 bg-green-600 text-white text-sm font-medium rounded-md hover:bg-green-700 transition-colors"
              >
                <Check className="w-4 h-4" />
                Save & Approve
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setIsEditing(false);
                  setEditedValue(item.lia_mapped_value || '');
                }}
                className="px-3 py-2 bg-gray-200 text-gray-700 text-sm font-medium rounded-md hover:bg-gray-300 transition-colors"
              >
                Cancel
              </button>
            </>
          ) : (
            <>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onApprove();
                }}
                className="flex-1 flex items-center justify-center gap-1 px-3 py-2 bg-green-600 text-white text-sm font-medium rounded-md hover:bg-green-700 transition-colors"
              >
                <Check className="w-4 h-4" />
                Approve
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setIsEditing(true);
                }}
                className="flex items-center justify-center gap-1 px-3 py-2 bg-blue-600 text-white text-sm font-medium rounded-md hover:bg-blue-700 transition-colors"
              >
                <Edit3 className="w-4 h-4" />
                Edit
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onReject();
                }}
                className="flex items-center justify-center gap-1 px-3 py-2 bg-red-100 text-red-700 text-sm font-medium rounded-md hover:bg-red-200 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      )}

      {/* Approved/Rejected Status */}
      {item.approved !== undefined && (
        <div
          className={cn(
            'flex items-center justify-center gap-2 mt-3 pt-3 border-t text-sm font-medium',
            item.approved ? 'text-green-700 border-green-200' : 'text-red-700 border-red-200'
          )}
        >
          {item.approved ? (
            <>
              <Check className="w-4 h-4" />
              Approved
              {item.edited_value && item.edited_value !== item.lia_mapped_value && (
                <span className="text-xs text-gray-500">(edited)</span>
              )}
            </>
          ) : (
            <>
              <X className="w-4 h-4" />
              Rejected
            </>
          )}
        </div>
      )}
    </div>
  );
}
