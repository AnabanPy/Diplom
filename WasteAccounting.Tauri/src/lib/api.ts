import { invoke } from "@tauri-apps/api/core";

import { localizeApiError } from "./apiErrors";
import { cachedQuery, invalidateQueryCache } from "./queryCache";

import type {
  BatchBalanceDto,
  BatchDto,
  BatchQueryParams,
  ClassifyBatchRequest,
  CreateBatchRequest,
  CreateOperationRequest,
  DepartmentDto,
  OrganizationDto,
  LoginResponse,
  RejectBatchRequest,
  ReportType,
  ReportingDashboardDto,
  StoredReportDto,
  UserProfileDto,
  WasteOperationDto,
  WasteTypeDto,
} from "../types/api";

interface ApiResult {
  ok: boolean;
  status: number;
  body: string;
}

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

function parseApiError(body: string, status: number): string {
  try {
    const data = JSON.parse(body) as { detail?: unknown };
    if (typeof data.detail === "string") return localizeApiError(data.detail);
    if (Array.isArray(data.detail)) {
      return localizeApiError(
        data.detail
          .map((item) => {
            if (typeof item === "string") return item;
            if (item && typeof item === "object" && "msg" in item) {
              return String((item as { msg: unknown }).msg);
            }
            return JSON.stringify(item);
          })
          .join("; "),
      );
    }
  } catch {
    // ignore
  }
  return localizeApiError(body || `Ошибка сервера (${status})`);
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const result = await invoke<ApiResult>("api_request", {
    method,
    path,
    body: body != null ? JSON.stringify(body) : null,
    idempotencyKey: null,
  });

  if (!result.ok) {
    throw new ApiError(parseApiError(result.body, result.status), result.status);
  }

  if (!result.body) return {} as T;
  return JSON.parse(result.body) as T;
}

export async function setApiToken(token: string | null): Promise<void> {
  await invoke("set_api_token", { token });
}

export async function getHealth(): Promise<Record<string, unknown>> {
  return request("GET", "core/health");
}

export async function login(email: string, password: string): Promise<LoginResponse | null> {
  try {
    const data = await request<LoginResponse>("POST", "auth/login", { email, password });
    if (data.access_token) await setApiToken(data.access_token);
    return data;
  } catch {
    return null;
  }
}

export async function getCurrentUser(): Promise<UserProfileDto | null> {
  try {
    return await request<UserProfileDto>("GET", "auth/user");
  } catch {
    return null;
  }
}

interface WasteTypesPage {
  items?: WasteTypeDto[];
  total?: number;
}

function parseWasteTypesPage(body: unknown): { items: WasteTypeDto[]; total?: number } {
  if (Array.isArray(body)) {
    return { items: body as WasteTypeDto[], total: body.length };
  }
  if (body && typeof body === "object") {
    const page = body as WasteTypesPage;
    if (Array.isArray(page.items)) {
      return { items: page.items, total: page.total };
    }
  }
  return { items: [] };
}

export async function getWasteTypesPage(
  page = 1,
  pageSize = 500,
  q?: string,
): Promise<{ items: WasteTypeDto[]; total?: number }> {
  const parts = [`page=${page}`, `page_size=${pageSize}`];
  if (q?.trim()) parts.push(`q=${encodeURIComponent(q.trim())}`);
  const body = await request<unknown>("GET", `core/waste-types?${parts.join("&")}`);
  return parseWasteTypesPage(body);
}

export async function getAllWasteTypes(): Promise<WasteTypeDto[]> {
  const pageSize = 500;
  const first = await getWasteTypesPage(1, pageSize);
  const all = [...first.items];
  const total = first.total ?? first.items.length;
  const pages = Math.ceil(total / pageSize);
  for (let page = 2; page <= pages; page += 1) {
    const next = await getWasteTypesPage(page, pageSize);
    all.push(...next.items);
  }
  return all;
}

export async function getWasteTypes(): Promise<WasteTypeDto[]> {
  return getAllWasteTypes();
}

export function invalidateApiCache(): void {
  invalidateQueryCache();
}

export async function getDepartments(): Promise<DepartmentDto[]> {
  return cachedQuery("departments", () => request<DepartmentDto[]>("GET", "core/departments"));
}

export async function getOrganizations(): Promise<OrganizationDto[]> {
  return cachedQuery("organizations", () =>
    request<OrganizationDto[]>("GET", "core/organizations"),
  );
}

function buildBatchQuery(params?: BatchQueryParams): string {
  if (!params) return "accounting/batches";
  const parts: string[] = [];
  if (params.status) parts.push(`status=${encodeURIComponent(params.status)}`);
  if (params.date_from) parts.push(`date_from=${encodeURIComponent(params.date_from)}`);
  if (params.date_to) parts.push(`date_to=${encodeURIComponent(params.date_to)}`);
  if (params.source_department) {
    parts.push(`source_department=${encodeURIComponent(params.source_department)}`);
  }
  return parts.length ? `accounting/batches?${parts.join("&")}` : "accounting/batches";
}

function batchesCacheKey(params?: BatchQueryParams): string {
  return `batches:${JSON.stringify(params ?? {})}`;
}

export async function getBatches(params?: BatchQueryParams): Promise<BatchDto[]> {
  const path = buildBatchQuery(params);
  return cachedQuery(batchesCacheKey(params), () => request<BatchDto[]>("GET", path));
}

export async function createBatch(data: CreateBatchRequest): Promise<BatchDto> {
  const batch = await request<BatchDto>("POST", "accounting/batches", data);
  invalidateQueryCache("batches:");
  return batch;
}

export async function getBatch(batchId: number): Promise<BatchDto> {
  return request<BatchDto>("GET", `accounting/batches/${batchId}`);
}

export async function downloadBatchDocument(
  batchId: number,
  docId: number,
  fileName?: string,
): Promise<string> {
  return invoke<string>("api_download_document", {
    batchId,
    docId,
    fileName: fileName ?? null,
  });
}

export async function uploadBatchDocument(
  batchId: number,
  filePath: string,
  documentType: "confirming" | "reception_act",
): Promise<void> {
  const result = await invoke<{ ok: boolean; status: number; body: string }>(
    "api_upload_document",
    { batchId, filePath, documentType },
  );
  if (!result.ok) {
    throw new ApiError(parseApiError(result.body, result.status), result.status);
  }
}

export async function classifyBatch(
  batchId: number,
  data: ClassifyBatchRequest,
): Promise<BatchDto> {
  const batch = await request<BatchDto>("PATCH", `accounting/batches/${batchId}/classify`, data);
  invalidateQueryCache("batches:");
  invalidateQueryCache(`class-history:${batchId}`);
  return batch;
}

export async function rejectBatch(batchId: number, data: RejectBatchRequest): Promise<BatchDto> {
  const batch = await request<BatchDto>("PATCH", `accounting/batches/${batchId}/reject`, data);
  invalidateQueryCache("batches:");
  invalidateQueryCache(`class-history:${batchId}`);
  return batch;
}

export async function getClassificationHistory(batchId: number): Promise<WasteOperationDto[]> {
  return cachedQuery(`class-history:${batchId}`, () =>
    request<WasteOperationDto[]>(
      "GET",
      `accounting/batches/${batchId}/classification-history`,
    ),
  );
}

export async function getBatchBalance(batchId: number): Promise<BatchBalanceDto> {
  return cachedQuery(`balance:${batchId}`, () =>
    request<BatchBalanceDto>("GET", `accounting/batches/${batchId}/balance`),
  );
}

export async function createOperation(data: CreateOperationRequest): Promise<WasteOperationDto> {
  const op = await request<WasteOperationDto>("POST", "accounting/operations", data);
  invalidateQueryCache("batches:");
  invalidateQueryCache(`balance:${data.batch_id}`);
  invalidateQueryCache("operations:");
  return op;
}

export async function getOperations(
  batchId?: number,
  operationType?: string,
): Promise<WasteOperationDto[]> {
  const parts: string[] = [];
  if (batchId != null) parts.push(`batch_id=${batchId}`);
  if (operationType) parts.push(`operation_type=${encodeURIComponent(operationType)}`);
  const query = parts.length ? `?${parts.join("&")}` : "";
  const cacheKey = `operations:${batchId ?? "all"}:${operationType ?? ""}`;
  return cachedQuery(cacheKey, () =>
    request<WasteOperationDto[]>("GET", `accounting/operations${query}`),
  );
}

export async function getReportingDashboard(): Promise<ReportingDashboardDto> {
  return cachedQuery("reporting:dashboard", () =>
    request<ReportingDashboardDto>("GET", "reporting/dashboard"),
  );
}

function parseStoredReports(body: unknown): StoredReportDto[] {
  if (Array.isArray(body)) return body as StoredReportDto[];
  if (body && typeof body === "object" && Array.isArray((body as { items?: unknown }).items)) {
    return (body as { items: StoredReportDto[] }).items;
  }
  return [];
}

export async function getStoredReports(): Promise<StoredReportDto[]> {
  return cachedQuery("stored-reports", async () => {
    const body = await request<unknown>("GET", "reporting/reports");
    return parseStoredReports(body);
  });
}

export async function uploadStoredReport(options: {
  fileName: string;
  bytes: Uint8Array;
  reportType: ReportType;
  title: string;
  dateFrom?: string;
  dateTo?: string;
}): Promise<StoredReportDto | null> {
  const result = await invoke<{ ok: boolean; status: number; body: string }>("api_upload_report", {
    fileName: options.fileName,
    bytes: Array.from(options.bytes),
    reportType: options.reportType,
    title: options.title,
    dateFrom: options.dateFrom ?? null,
    dateTo: options.dateTo ?? null,
    idempotencyKey: null,
  });
  if (!result.ok) {
    throw new ApiError(parseApiError(result.body, result.status), result.status);
  }
  invalidateQueryCache("stored-reports");
  if (!result.body) return null;
  return JSON.parse(result.body) as StoredReportDto;
}

export async function downloadStoredReport(
  reportId: number,
  fileName?: string,
): Promise<string> {
  return invoke<string>("api_download_report", {
    reportId,
    fileName: fileName ?? null,
  });
}

export function inferRoleFromEmail(email: string): string {
  const local = email.split("@")[0]?.toLowerCase() ?? "";
  if (local.includes("operator")) return "operator";
  if (local.includes("chief")) return "chief";
  if (local.includes("ecologist") || local.includes("ecolog")) return "ecologist";
  if (local.includes("admin")) return "admin";
  return "";
}
