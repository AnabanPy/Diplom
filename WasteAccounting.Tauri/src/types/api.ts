export interface LoginResponse {
  access_token?: string;
  role?: string;
  full_name?: string;
}

export interface UserProfileDto {
  id: number;
  email?: string;
  full_name?: string;
  role?: string;
  is_active?: boolean;
}

export interface BatchDto {
  id: number;
  code?: string;
  name?: string;
  fkko_code?: string;
  hazard_class?: number;
  volume?: number;
  volume_unit?: string;
  volume_tons?: number;
  received_at?: string;
  status?: string;
  source_department?: string;
  storage_deadline_hours?: number;
  processed_tons?: number;
  disposed_tons?: number;
  remaining_tons?: number;
  organization_id?: number | null;
  composition?: string | null;
  documents?: BatchDocumentDto[];
}

export interface BatchDocumentDto {
  id: number;
  document_type?: string;
  file_name?: string;
  created_at?: string;
}

export interface BatchQueryParams {
  status?: string;
  date_from?: string;
  date_to?: string;
  source_department?: string;
}

export interface BatchBalanceDto {
  batch_id: number;
  batch_code?: string;
  received_tons: number;
  processed_tons: number;
  disposed_tons: number;
  remaining_tons: number;
}

export interface WasteTypeDto {
  id: number;
  code?: string;
  name?: string;
  fkko_code?: string;
  hazard_class?: number;
  registration_allowed?: boolean;
}

export interface DepartmentDto {
  id: number;
  name?: string;
  code?: string;
}

export interface OrganizationDto {
  id: number;
  name?: string;
  address?: string;
  email?: string;
  phone?: string;
}

export interface CreateBatchRequest {
  code: string;
  name: string;
  fkko_code: string;
  hazard_class: number;
  volume: number;
  volume_unit: string;
  volume_tons: number;
  storage_deadline_hours: number;
  source_department?: string;
  composition?: string;
}

export interface ClassifyBatchRequest {
  hazard_class: number;
  classification_note: string;
}

export interface RejectBatchRequest {
  reason: string;
}

export interface CreateOperationRequest {
  batch_id: number;
  operation_type: string;
  quantity_tons: number;
  organization_id?: number;
  notes?: string;
}

export interface WasteOperationDto {
  id: number;
  batch_id?: number;
  operation_type?: string;
  quantity_tons: number;
  operation_at?: string;
  notes?: string;
  user_name?: string;
  old_hazard_class?: number;
  new_hazard_class?: number;
}

export interface ReportingDashboardDto {
  organization_name?: string;
  total_batches: number;
  total_volume_tons: number;
  total_processed_tons: number;
  total_disposed_tons: number;
  total_remaining_tons: number;
  operations_count: number;
  pending_classification_count?: number;
  overdue_storage_count?: number;
}

export interface StoredReportDto {
  id: number;
  report_type?: string;
  title?: string;
  file_name?: string;
  content_type?: string;
  file_size?: number;
  date_from?: string | null;
  date_to?: string | null;
  created_at?: string;
}

export type ReportType =
  | "batches_excel"
  | "classification_excel"
  | "operations_excel"
  | "operations_pdf"
  | "dashboard_pdf";

export interface BatchMeta {
  batchId: number;
  batchCode: string;
  composition?: string;
  confirmingDocumentPath?: string;
  actDocumentPath?: string;
  updatedAt: string;
}

export interface SessionUser {
  login: string;
  fullName: string;
  role: string;
}
