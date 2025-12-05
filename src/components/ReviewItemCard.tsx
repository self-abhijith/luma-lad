'use client';

import { useState } from 'react';
import { Check, X, Edit3, FileText, AlertCircle, Shield, DollarSign } from 'lucide-react';
import { ReviewItem } from '@/types/review';
import { cn, formatConfidence, getPriorityColor, getPriorityBadgeColor, formatReviewReason } from '@/lib/utils';

interface ReviewItemCardProps {
  item: ReviewItem;
  isSelected: boolean;
  onSelect: () => void;
  onApprove: (editedValue?: string) => void;
  onReject: () => void;
}

export function ReviewItemCard({
  item,
  isSelected,
  onSelect,
  onApprove,
  onReject,
}: ReviewItemCardProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editedValue, setEditedValue] = useState(item.mapped_value || '');

  const handleApprove = () => {
    if (isEditing && editedValue !== item.mapped_value) {
      onApprove(editedValue);
    } else {
      onApprove();
    }
    setIsEditing(false);
  };

  const handleStartEdit = () => {
    setEditedValue(item.mapped_value || '');
    setIsEditing(true);
  };

  const getReasonIcon = (reason: string) => {
    if (reason.includes('pii')) return <Shield className="w-3 h-3" />;
    if (reason.includes('financial')) return <DollarSign className="w-3 h-3" />;
    if (reason.includes('confidence')) return <AlertCircle className="w-3 h-3" />;
    return <AlertCircle className="w-3 h-3" />;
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
              getPriorityColor(item.priority)
            )}
          >
            {item.priority}
          </span>
          {item.ocr_field.is_pii && (
            <span className="px-2 py-0.5 text-xs font-medium rounded-full bg-purple-100 text-purple-800">
              <Shield className="w-3 h-3 inline mr-1" />
              PII
            </span>
          )}
        </div>
        {item.ocr_field.page_numbers.length > 0 && (
          <span className="flex items-center gap-1 text-xs text-gray-500">
            <FileText className="w-3 h-3" />
            Page {item.ocr_field.page_numbers.join(', ')}
          </span>
        )}
      </div>

      {/* Field Names */}
      <div className="mb-3">
        <div className="text-sm font-medium text-gray-900">{item.ocr_field.field_name}</div>
        <div className="text-xs text-gray-500 mt-0.5">
          {item.ocr_field.section}
          {item.ocr_field.subsection && ` > ${item.ocr_field.subsection}`}
        </div>
      </div>

      {/* Value Display/Edit */}
      <div className="mb-3">
        <div className="text-xs text-gray-500 mb-1">Value</div>
        {isEditing ? (
          <input
            type="text"
            value={editedValue}
            onChange={(e) => setEditedValue(e.target.value)}
            onClick={(e) => e.stopPropagation()}
            className="w-full px-3 py-2 border border-blue-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            autoFocus
          />
        ) : (
          <div className="px-3 py-2 bg-gray-50 rounded-md text-sm font-mono">
            {item.mapped_value || <span className="text-gray-400 italic">Empty</span>}
          </div>
        )}
      </div>

      {/* LIA Mapping Info */}
      <div className="mb-3 p-2 bg-blue-50 rounded-md border border-blue-100">
        <div className="text-xs font-medium text-blue-800 mb-1">
          Maps to: {item.lia_mapping.field_path}
        </div>
        <div className="text-xs text-blue-700">{item.lia_mapping.description}</div>
        {item.lia_mapping.enum_values && (
          <div className="text-xs text-blue-600 mt-1">
            Allowed: {item.lia_mapping.enum_values.slice(0, 5).join(', ')}
            {item.lia_mapping.enum_values.length > 5 && '...'}
          </div>
        )}
      </div>

      {/* Confidence & Reasons */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <span className="text-xs text-gray-500">OCR Confidence:</span>
          <span
            className={cn(
              'text-xs font-medium px-2 py-0.5 rounded',
              item.ocr_field.confidence >= 90
                ? 'bg-green-100 text-green-800'
                : item.ocr_field.confidence >= 70
                ? 'bg-amber-100 text-amber-800'
                : 'bg-red-100 text-red-800'
            )}
          >
            {formatConfidence(item.ocr_field.confidence)}
          </span>
        </div>
      </div>

      {/* Review Reasons */}
      {item.review_reasons.length > 0 && (
        <div className="flex flex-wrap gap-1 mb-3">
          {item.review_reasons.map((reason, idx) => (
            <span
              key={idx}
              className="inline-flex items-center gap-1 px-2 py-0.5 text-xs bg-gray-100 text-gray-700 rounded"
            >
              {getReasonIcon(reason)}
              {formatReviewReason(reason)}
            </span>
          ))}
        </div>
      )}

      {/* Action Buttons */}
      {item.review_required && item.approved === undefined && (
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
                  setEditedValue(item.mapped_value || '');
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
                  handleStartEdit();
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
              {item.edited_value && item.edited_value !== item.mapped_value && (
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
