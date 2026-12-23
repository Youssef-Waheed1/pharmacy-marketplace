// Types for the backend API. Private listing fields exist only in ListingManage.
export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details: Array<{ field: string; message: string; type: string }>;
  };
}

export type AccountType = "buyer" | "seller" | "both";

export interface UserPublic {
  id: number;
  email: string;
  display_name: string;
  city: string;
  experience_years: number;
  phone: string | null;
  role: "user" | "admin";
  account_type: AccountType | null;
  is_blocked: boolean;
  created_at: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
}

export type VerificationKind = "buyer" | "seller";
export type VerificationStatus = "pending" | "verified" | "rejected" | "revoked";

export interface VerificationPublic {
  id: number;
  kind: VerificationKind;
  status: VerificationStatus;
  note: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface VerificationAdminPublic extends VerificationPublic {
  user_id: number;
  email: string;
  display_name: string;
  content_type: string | null;
  size_bytes: number | null;
}

export type ListingStatus =
  | "draft"
  | "pending"
  | "verified"
  | "rejected"
  | "suspended"
  | "sold"
  | "withdrawn";

export interface ListingPublic {
  id: number;
  listing_type: "sale";
  area: string;
  price: number;
  size_sqm: number;
  summary: string;
  status: ListingStatus;
  created_at: string;
  updated_at: string;
}

export interface ListingPrivatePublic {
  pharmacy_name: string;
  exact_address: string;
  phone: string;
  whatsapp: string | null;
}

export interface ListingManage extends ListingPublic {
  seller_id: number;
  suspended_reason: string | null;
  private: ListingPrivatePublic;
}

export interface ListingListResponse {
  items: ListingPublic[];
  total: number;
  page: number;
  size: number;
}

export interface ListingPayload {
  listing_type: "sale";
  area: string;
  price: number;
  size_sqm: number;
  summary: string;
  private: {
    pharmacy_name: string;
    exact_address: string;
    phone: string;
    whatsapp?: string | null;
  };
}

export type FileStatus = "pending" | "approved" | "rejected";

export interface DocumentPublic {
  id: number;
  listing_id: number;
  doc_type: string;
  content_type: string;
  size_bytes: number;
  status: FileStatus;
  note: string | null;
  uploaded_at: string;
  reviewed_at: string | null;
}

export interface PhotoPublic {
  id: number;
  listing_id: number;
  content_type: string;
  size_bytes: number;
  status: FileStatus;
  note: string | null;
  uploaded_at: string;
  reviewed_at: string | null;
}

export type InquiryStatus = "pending" | "approved" | "rejected" | "withdrawn" | "blocked";
export type AgreementStatus = "pending" | "accepted";

export interface InquiryBuyerView {
  id: number;
  listing_id: number;
  listing_area: string;
  listing_price: number;
  message: string;
  status: InquiryStatus;
  revealed_at: string | null;
  created_at: string;
  agreement_status: AgreementStatus;
  deal_id: number | null;
}

export interface SellerInquiryView {
  id: number;
  listing_id: number;
  buyer_city: string;
  buyer_experience_years: number;
  buyer_verified: boolean;
  message: string;
  status: InquiryStatus;
  revealed_at: string | null;
  created_at: string;
  agreement_status: AgreementStatus;
  deal_id: number | null;
  buyer_name?: string;
  buyer_email?: string;
  buyer_phone?: string | null;
}

export interface AdminInquiryView extends SellerInquiryView {
  buyer_id: number;
  buyer_name: string;
  buyer_email: string;
  buyer_phone: string | null;
}

export interface ContactOut {
  pharmacy_name: string;
  exact_address: string;
  phone: string;
  whatsapp: string | null;
  seller_name: string;
}

export type ViewingStatus = "requested" | "scheduled" | "completed" | "cancelled";

export interface ViewingPublic {
  id: number;
  inquiry_id: number;
  requested_time: string;
  scheduled_time: string | null;
  note: string | null;
  status: ViewingStatus;
  created_at: string;
  updated_at: string;
}

export type DealState =
  | "interest"
  | "viewing"
  | "negotiation"
  | "agreed"
  | "license_transfer"
  | "closed"
  | "cancelled";

export interface DealPublic {
  id: number;
  listing_id: number;
  inquiry_id: number;
  state: DealState;
  cancel_reason: string | null;
  created_at: string;
  updated_at: string;
}

export interface AdminUserListResponse {
  items: UserPublic[];
  total: number;
  page: number;
  size: number;
}

export interface AdminDealView {
  id: number;
  listing_id: number;
  listing_area: string;
  inquiry_id: number;
  seller_email: string;
  buyer_email: string;
  state: DealState;
  cancel_reason: string | null;
  created_at: string;
  updated_at: string;
}

export interface AdminDealListResponse {
  items: AdminDealView[];
  total: number;
  page: number;
  size: number;
}

export interface AuditLogPublic {
  id: number;
  actor_id: number | null;
  actor_name: string | null;
  action: string;
  entity_type: string | null;
  entity_id: number | null;
  details: Record<string, unknown>;
  created_at: string;
}

export interface AuditLogListResponse {
  items: AuditLogPublic[];
  total: number;
  page: number;
  size: number;
}
