import { PrepareReviewRequest, PrepareReviewResponse, UploadProcessResponse } from '@/types/review';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8001/api/v1';

/**
 * Prepare review data by running GLP mapping on OCR data
 */
export async function prepareReview(request: PrepareReviewRequest): Promise<PrepareReviewResponse> {
  const response = await fetch(`${API_BASE_URL}/review/prepare-combined-review`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(request),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: 'Unknown error' }));
    throw new Error(error.detail || `HTTP error! status: ${response.status}`);
  }

  return response.json();
}

/**
 * Upload PDF and process with OCR (MP-U API)
 * Returns the extracted JSON data along with metadata
 */
export async function uploadPdfAndProcess(file: File, username: string): Promise<UploadProcessResponse> {
  const formData = new FormData();
  formData.append('pdf_file', file);  // Backend expects 'pdf_file' field name
  formData.append('username', username);
  formData.append('broker_dealer', 'local-upload');

  const response = await fetch(`${API_BASE_URL}/local-pdf/markdown-process/upload`, {
    method: 'POST',
    body: formData,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: 'Unknown error' }));
    throw new Error(error.detail || `HTTP error! status: ${response.status}`);
  }

  return response.json();
}

/**
 * Save review results back to the server
 */
export async function saveReview(applicationId: string, reviewItems: Array<{
  id: string;
  approved_value: string;
  reviewed_by: string;
  notes?: string;
}>): Promise<{ status: string; message: string }> {
  const response = await fetch(`${API_BASE_URL}/review/save-review/${applicationId}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ items: reviewItems }),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: 'Unknown error' }));
    throw new Error(error.detail || `HTTP error! status: ${response.status}`);
  }

  return response.json();
}
