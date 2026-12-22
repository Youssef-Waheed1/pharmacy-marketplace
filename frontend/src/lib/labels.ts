import type {
  AgreementStatus,
  DealState,
  FileStatus,
  InquiryStatus,
  ListingStatus,
  VerificationKind,
  VerificationStatus,
  ViewingStatus,
} from "@/lib/types";

export const listingStatusLabels: Record<ListingStatus, string> = {
  draft: "مسودة",
  pending: "تحت المراجعة",
  verified: "موثق",
  rejected: "مرفوض",
  suspended: "موقوف",
  sold: "مباع",
  withdrawn: "مسحوب",
};

export const inquiryStatusLabels: Record<InquiryStatus, string> = {
  pending: "في انتظار قرار البائع",
  approved: "موافق عليه",
  rejected: "مرفوض",
  withdrawn: "مسحوب",
  blocked: "غير متاح الآن. تواصل مع الدعم.",
};

export const agreementLabels: Record<AgreementStatus, string> = {
  pending: "لم يتم القبول",
  accepted: "مقبولة",
};

export const viewingStatusLabels: Record<ViewingStatus, string> = {
  requested: "مطلوبة",
  scheduled: "محددة",
  completed: "تمت",
  cancelled: "ملغاة",
};

export const dealStateLabels: Record<DealState, string> = {
  interest: "اهتمام",
  viewing: "معاينة",
  negotiation: "تفاوض",
  agreed: "متفق عليه",
  license_transfer: "نقل الترخيص",
  closed: "مغلق",
  cancelled: "ملغى",
};

export const verificationStatusLabels: Record<VerificationStatus, string> = {
  pending: "تحت المراجعة",
  verified: "موثق",
  rejected: "مرفوض",
  revoked: "ملغى",
};

export const verificationKindLabels: Record<VerificationKind, string> = {
  buyer: "مشتري (صيدلي)",
  seller: "بائع",
};

export const fileStatusLabels: Record<FileStatus, string> = {
  pending: "تحت المراجعة",
  approved: "مقبول",
  rejected: "مرفوض",
};

export const docTypeLabels: Record<string, string> = {
  license: "الترخيص",
  sales_report: "تقرير المبيعات",
  lease: "عقد الإيجار",
  inspection_note: "ملاحظات التفتيش",
};

export const dealNextState: Partial<Record<DealState, DealState>> = {
  interest: "viewing",
  viewing: "negotiation",
  negotiation: "agreed",
  agreed: "license_transfer",
  license_transfer: "closed",
};

export const cancelReasonLabels: Record<string, string> = {
  other_deal_agreed: "أخرى: تم الاتفاق على صفقة أخرى",
  cancelled_by_seller: "ألغاها البائع",
  cancelled_by_buyer: "ألغاها المشتري",
  inquiry_blocked: "تم حظر الطلب",
  buyer_verification_revoked: "تم إلغاء توثيق المشتري",
  buyer_blocked: "تم حظر المشتري",
  listing_rejected: "تم رفض الإعلان",
};

export const suspendedReasonLabels: Record<string, string> = {
  admin: "إيقاف من الإدارة",
  seller_revoked: "إلغاء توثيق البائع",
};
