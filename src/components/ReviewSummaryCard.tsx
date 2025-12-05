'use client';

import { ReviewSummary } from '@/types/review';
import { CheckCircle2, AlertTriangle, Clock, TrendingDown, FileCheck } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ReviewSummaryCardProps {
  summary: ReviewSummary;
  reviewedCount: number;
  approvedCount: number;
  rejectedCount: number;
}

export function ReviewSummaryCard({
  summary,
  reviewedCount,
  approvedCount,
  rejectedCount,
}: ReviewSummaryCardProps) {
  const pendingCount = summary.requires_review - reviewedCount;
  const progressPercent = summary.requires_review > 0
    ? Math.round((reviewedCount / summary.requires_review) * 100)
    : 100;

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
      {/* Main Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <div className="text-center">
          <div className="text-3xl font-bold text-blue-600">{summary.mapped_to_lia}</div>
          <div className="text-xs text-gray-500 mt-1">Fields Mapped</div>
        </div>
        <div className="text-center">
          <div className="text-3xl font-bold text-amber-600">{summary.requires_review}</div>
          <div className="text-xs text-gray-500 mt-1">Need Review</div>
        </div>
        <div className="text-center">
          <div className="text-3xl font-bold text-green-600">{summary.auto_approved}</div>
          <div className="text-xs text-gray-500 mt-1">Auto Approved</div>
        </div>
        <div className="text-center">
          <div className="text-3xl font-bold text-purple-600">
            {Math.round(summary.review_reduction_percent)}%
          </div>
          <div className="text-xs text-gray-500 mt-1">Reduction</div>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="mb-4">
        <div className="flex items-center justify-between text-sm mb-2">
          <span className="font-medium text-gray-700">Review Progress</span>
          <span className="text-gray-500">{reviewedCount} / {summary.requires_review} reviewed</span>
        </div>
        <div className="h-3 bg-gray-200 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-blue-500 to-blue-600 transition-all duration-500"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {/* Priority Breakdown */}
      <div className="flex items-center gap-4 mb-4">
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-red-500" />
          <span className="text-sm text-gray-600">High: {summary.high_priority_count}</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-amber-500" />
          <span className="text-sm text-gray-600">Medium: {summary.medium_priority_count}</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-green-500" />
          <span className="text-sm text-gray-600">Low: {summary.low_priority_count}</span>
        </div>
      </div>

      {/* Review Status */}
      <div className="grid grid-cols-3 gap-3 pt-4 border-t border-gray-100">
        <div className={cn(
          'flex items-center gap-2 px-3 py-2 rounded-lg',
          pendingCount > 0 ? 'bg-amber-50' : 'bg-gray-50'
        )}>
          <Clock className={cn('w-4 h-4', pendingCount > 0 ? 'text-amber-600' : 'text-gray-400')} />
          <div>
            <div className="text-lg font-semibold text-gray-900">{pendingCount}</div>
            <div className="text-xs text-gray-500">Pending</div>
          </div>
        </div>
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-green-50">
          <CheckCircle2 className="w-4 h-4 text-green-600" />
          <div>
            <div className="text-lg font-semibold text-gray-900">{approvedCount}</div>
            <div className="text-xs text-gray-500">Approved</div>
          </div>
        </div>
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-red-50">
          <AlertTriangle className="w-4 h-4 text-red-600" />
          <div>
            <div className="text-lg font-semibold text-gray-900">{rejectedCount}</div>
            <div className="text-xs text-gray-500">Rejected</div>
          </div>
        </div>
      </div>

      {/* Efficiency Message */}
      <div className="mt-4 p-3 bg-gradient-to-r from-blue-50 to-purple-50 rounded-lg border border-blue-100">
        <div className="flex items-center gap-2 text-sm">
          <TrendingDown className="w-4 h-4 text-blue-600" />
          <span className="text-blue-800">
            <strong>{summary.total_ocr_fields - summary.requires_review}</strong> fields skipped
            (saved ~{Math.round((summary.total_ocr_fields - summary.requires_review) * 0.5)} min)
          </span>
        </div>
      </div>
    </div>
  );
}
