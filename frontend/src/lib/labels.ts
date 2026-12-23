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

export const auditActionLabels: Record<string, string> = {
  "verification.uploaded": "رفع إثبات توثيق",
  "verification.verified": "توثيق حساب",
  "verification.rejected": "رفض توثيق",
  "verification.revoked": "إلغاء توثيق",
  "verification.restored": "استعادة توثيق",
  "verification.file_downloaded": "تنزيل ملف توثيق",
  "admin.verification_file_viewed": "عرض ملف توثيق",
  "viewing.requested": "طلب معاينة",
  "viewing.scheduled": "تحديد موعد معاينة",
  "viewing.completed": "إتمام معاينة",
  "viewing.cancelled": "إلغاء معاينة",
  "deal.transitioned": "انتقال حالة صفقة",
  "deal.created": "إنشاء صفقة",
  "deal.cancelled": "إلغاء صفقة",
  "deal.frozen": "تجميد صفقة",
  "listing.created": "إنشاء إعلان",
  "listing.updated": "تعديل إعلان",
  "listing.material_edit": "تعديل جوهري لإعلان",
  "listing.submitted": "إرسال إعلان للمراجعة",
  "listing.withdrawn": "سحب إعلان",
  "listing.verified": "توثيق إعلان",
  "listing.rejected": "رفض إعلان",
  "listing.suspended": "إيقاف إعلان",
  "listing.restored": "استعادة إعلان",
  "listing.sold": "تمييز إعلان كمباع",
  "admin.listing_private_viewed": "عرض بيانات صيدلية خاصة",
  "admin.listing_documents_viewed": "عرض مستندات إعلان",
  "admin.document_viewed": "عرض مستند",
  "admin.photo_viewed": "عرض صورة",
  "admin.listing_inquiries_viewed": "عرض طلبات اهتمام إعلان",
  "reveal.failed": "فشل إظهار بيانات اتصال",
  "reveal.succeeded": "إظهار بيانات اتصال",
  "document.uploaded": "رفع مستند",
  "photo.uploaded": "رفع صورة",
  "document.approved": "قبول مستند",
  "document.rejected": "رفض مستند",
  "photo.approved": "قبول صورة",
  "photo.rejected": "رفض صورة",
  "inquiry.created": "إرسال طلب اهتمام",
  "inquiry.agreement_accepted": "قبول اتفاقية عمولة",
  "inquiry.approved": "موافقة على طلب اهتمام",
  "inquiry.rejected": "رفض طلب اهتمام",
  "inquiry.withdrawn": "سحب طلب اهتمام",
  "inquiry.blocked": "حظر طلب اهتمام",
  "user.blocked": "حظر مستخدم",
  "user.unblocked": "إلغاء حظر مستخدم",
};

export const auditEntityLabels: Record<string, string> = {
  listing: "إعلان",
  inquiry: "طلب اهتمام",
  deal: "صفقة",
  verification: "توثيق",
  user: "مستخدم",
  document: "مستند",
  photo: "صورة",
  viewing: "معاينة",
};

export const auditDetailKeyLabels: Record<string, string> = {
  user_id: "المستخدم",
  kind: "نوع التوثيق",
  listing_id: "الإعلان",
  inquiry_id: "الطلب",
  deal_id: "الصفقة",
  from: "من حالة",
  to: "إلى حالة",
  reason: "السبب",
  note: "ملاحظة",
  doc_type: "نوع المستند",
  version: "إصدار الاتفاقية",
};
