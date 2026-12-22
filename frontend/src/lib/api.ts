import type { ApiErrorBody } from "@/lib/types";

export const API_BASE = "/api/backend";

export class ApiError extends Error {
  status: number;
  code: string;
  details: Array<{ field: string; message: string; type: string }>;

  constructor(
    status: number,
    code: string,
    message: string,
    details: Array<{ field: string; message: string; type: string }> = [],
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

const TOKEN_KEY = "pm_token";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string): void {
  window.localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken(): void {
  window.localStorage.removeItem(TOKEN_KEY);
}

interface RequestOptions {
  method?: string;
  body?: unknown;
  formData?: FormData;
  auth?: boolean;
}

export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = {};
  const token = options.auth === false ? null : getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  let body: BodyInit | undefined;
  if (options.formData) {
    body = options.formData;
  } else if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(options.body);
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method: options.method ?? "GET",
      headers,
      body,
    });
  } catch {
    throw new ApiError(0, "NETWORK_ERROR", "تعذر الاتصال بالخادم. تأكد من تشغيل الخادم وحاول مرة أخرى.");
  }

  if (response.status === 204) return undefined as T;
  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }
  if (!response.ok) {
    const errorBody = data as ApiErrorBody | null;
    const err = errorBody?.error;
    throw new ApiError(
      response.status,
      err?.code ?? "ERROR",
      err?.message ?? "حدث خطأ غير متوقع.",
      err?.details ?? [],
    );
  }
  return data as T;
}

export async function downloadBlob(path: string): Promise<Blob> {
  const headers: Record<string, string> = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, { headers });
  } catch {
    throw new ApiError(0, "NETWORK_ERROR", "تعذر الاتصال بالخادم.");
  }
  if (!response.ok) {
    let code = "ERROR";
    try {
      const body = (await response.json()) as ApiErrorBody;
      code = body.error?.code ?? "ERROR";
    } catch {
      // ignore non-JSON error body
    }
    throw new ApiError(response.status, code, MESSAGES[code] ?? "تعذر فتح الملف.");
  }
  return response.blob();
}

export function openBlob(blob: Blob): void {
  const url = URL.createObjectURL(blob);
  window.open(url, "_blank", "noopener");
  window.setTimeout(() => URL.revokeObjectURL(url), 60000);
}

const MESSAGES: Record<string, string> = {
  NETWORK_ERROR: "تعذر الاتصال بالخادم. تأكد من تشغيل الخادم وحاول مرة أخرى.",
  VALIDATION_ERROR: "تحقق من البيانات المدخلة.",
  CONTACT_PATTERN: "لا يمكن كتابة أرقام هاتف أو بريد إلكتروني أو روابط في النص.",
  EMAIL_TAKEN: "هذا البريد الإلكتروني مسجل بالفعل.",
  INVALID_CREDENTIALS: "البريد الإلكتروني أو كلمة المرور غير صحيحة.",
  UNAUTHORIZED: "انتهت الجلسة. سجّل الدخول مرة أخرى.",
  FORBIDDEN: "ليس لديك صلاحية لهذا الإجراء.",
  NOT_FOUND: "العنصر المطلوب غير موجود.",
  BUYER_NOT_VERIFIED: "يلزم توثيق حسابك كصيدلي مشتري.",
  SELLER_NOT_VERIFIED: "يلزم توثيق حسابك كبائع.",
  BUYER_BLOCKED: "حسابك موقوف. تواصل مع الدعم.",
  DUPLICATE_INQUIRY: "لديك طلب نشط بالفعل على هذا الإعلان.",
  AGREEMENT_NOT_ACCEPTED: "يجب أن يقبل المشتري اتفاقية العمولة أولًا.",
  INVALID_STATE: "هذا الإجراء غير متاح في الحالة الحالية.",
  INVALID_TRANSITION: "لا يمكن الانتقال إلى هذه الحالة الآن.",
  DEAL_CONFLICT: "توجد صفقة أخرى متفق عليها على نفس الإعلان.",
  LISTING_FROZEN: "الإعلان موقوف أو تحت المراجعة، لا يمكن تنفيذ الإجراء الآن.",
  LISTING_NOT_AVAILABLE: "هذا الإعلان غير متاح الآن.",
  OPEN_DEAL: "يوجد صفقة مفتوحة، لا يمكن سحب الإعلان الآن.",
  DEAL_CLOSED: "هذه الصفقة غير نشطة.",
  REVEAL_NOT_ALLOWED: "غير متاح الآن. تواصل مع الدعم.",
  FILE_TOO_LARGE: "حجم الملف أكبر من 5 ميجابايت.",
  INVALID_FILE_TYPE: "نوع الملف غير مسموح.",
  INVALID_FILE: "الملف غير صالح.",
  ALREADY_ACCEPTED: "تم قبول الاتفاقية بالفعل.",
  VERIFICATION_PENDING: "إثباتك تحت المراجعة بالفعل.",
  VERIFICATION_VERIFIED: "حسابك موثق بالفعل.",
  INVALID_DOC_TYPE: "نوع المستند غير صحيح.",
  INVALID_KIND: "نوع التوثيق غير صحيح.",
};

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === "VALIDATION_ERROR" && error.details.length > 0) {
      return `تحقق من البيانات المدخلة: ${error.details.map((d) => d.message).join("، ")}`;
    }
    return MESSAGES[error.code] ?? error.message;
  }
  return "حدث خطأ غير متوقع.";
}
