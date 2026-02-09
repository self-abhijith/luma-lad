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

// ============================================
// Page-Wise Mapping Types (PWR API)
// ============================================

export interface PageWiseMappingRequest {
  ocr_json_data: Record<string, unknown>;
  glp_result_data: Record<string, unknown>;
  carrier_name: string;
  page_numbers?: number[];
  include_descriptions?: boolean;
  confidence_threshold?: number;
}

export interface OcrFieldBrief {
  field_name: string;
  value: string | null;
  section: string;
  subsection?: string;
  confidence: number;
}

export interface PageWiseReviewItem {
  id: string;
  // OCR side
  ocr_field_name: string;
  ocr_value: string | null;
  ocr_confidence: number;
  ocr_section: string;
  ocr_subsection: string | null;
  // LIA side
  lia_field_path: string;
  lia_mapped_value: string | null;
  lia_description: string | null;
  lia_field_type: string;
  lia_required: boolean;
  // Mapping metadata
  mapping_confidence: number;
  mapping_reasoning: string;
  // Review
  priority: ReviewPriority;
  review_required: boolean;
  review_reasons: string[];
  // Client-side state
  approved?: boolean;
  edited_value?: string;
}

export interface PageReviewData {
  page_number: number;
  ocr_fields_count: number;
  lia_fields_count: number;
  mapped_count: number;
  review_items: PageWiseReviewItem[];
  unmapped_ocr_fields: OcrFieldBrief[];
  unmapped_lia_fields: string[];
}

export interface PageWiseSummary {
  total_pages: number;
  pages_processed: number;
  total_ocr_fields: number;
  total_lia_fields: number;
  total_mappings: number;
  high_confidence_mappings: number;
  medium_confidence_mappings: number;
  low_confidence_mappings: number;
  requires_review_count: number;
  unmapped_ocr_count: number;
  unmapped_lia_count: number;
}

export interface PageWiseMappingResponse {
  status: string;
  application_id: string;
  carrier_name: string;
  pages: Record<string, PageReviewData>;
  summary: PageWiseSummary;
  processing_time_seconds: number;
  model_used: string;
  errors: string[];
}
