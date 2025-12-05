// Types matching the PCR API response

export type ReviewPriority = 'high' | 'medium' | 'low';

export interface OcrFieldInfo {
  field_name: string;
  value: string | null;
  confidence: number;
  page_numbers: number[];
  section: string;
  subsection: string | null;
  is_pii: boolean;
}

export interface LiaMappingInfo {
  field_path: string;
  field_name: string;
  lia_section: string;
  description: string;
  type: string;
  max_length: number | null;
  min_length: number | null;
  enum_values: string[] | null;
  pattern: string | null;
  required: boolean | null;
}

export interface ReviewItem {
  id: string;
  ocr_field: OcrFieldInfo;
  lia_mapping: LiaMappingInfo;
  extracted_value: string | null;
  mapped_value: string | null;
  priority: ReviewPriority;
  review_required: boolean;
  review_reasons: string[];
  glp_confidence: number | null;
  // Client-side state
  approved?: boolean;
  edited_value?: string;
  reviewed_by?: string;
}

export interface ReviewSummary {
  total_ocr_fields: number;
  mapped_to_lia: number;
  requires_review: number;
  auto_approved: number;
  review_reduction_percent: number;
  high_priority_count: number;
  medium_priority_count: number;
  low_priority_count: number;
}

export interface PrepareReviewResponse {
  status: string;
  application_id: string;
  review_items: ReviewItem[];
  summary: ReviewSummary;
  lia_model_version: string;
  carrier_name: string;
  processing_time_seconds: number;
  message: string | null;
}

export interface PrepareReviewRequest {
  input_json_data: Record<string, unknown>;
  username: string;
  carrier_name: string;
  product_type?: string;
  application_id?: string;
  confidence_threshold?: number;
}

// Upload response from MP-U API (MarkdownProcessResponse)
export interface UploadProcessResponse {
  status: string;
  message: string;
  application_id: string;
  processing_time_seconds: number;
  data?: {
    metadata?: {
      carrierName?: string;
      productName?: string;
      state?: string;
      total_pages?: number;
    };
    pages?: Record<string, unknown>;
    [key: string]: unknown;
  };
}
