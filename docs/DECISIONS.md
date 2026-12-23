# Decisions

| Date | Decision | Why |
|---|---|---|
| 2026-12-22 | Sale only in MVP | Rental legality not confirmed |
| 2026-12-22 | Modular monolith: routes → services → models | Simple for the current stage; AI plugs in through services |
| 2026-12-22 | Backend enforces every permission rule; frontend only hides | Frontend hiding is not security |
| 2026-12-22 | Single contact release rule | Removes conflicting rules, protects the seller |
| 2026-12-22 | One reveal endpoint; checks at call time: buyer verified, agreement accepted, inquiry approved, listing verified and not suspended, inquiry not blocked, deal active (not cancelled) | Every condition is checked live; a cancelled deal ends access |
| 2026-12-22 | Contact data in a separate ListingPrivate table | Public queries cannot leak it by accident |
| 2026-12-22 | AuditLog is Admin-only and stores no contact values; every reveal attempt (success or failure) is logged | The log must not become a side door |
| 2026-12-22 | Inquiry stores revealed_at (first success), no "revealed" status | Full history, simple status |
| 2026-12-22 | Seller sees only non-identifying buyer info (verified badge, city, experience) until approval, then name and contact | Seller decides with useful info; buyer identity stays hidden early |
| 2026-12-22 | One active inquiry per buyer per listing | Stops spam and duplicate threads |
| 2026-12-22 | One account per person; role only marks admin; seller and buyer abilities come from Verification (one record per kind) | One person may be both buyer and seller |
| 2026-12-22 | Only one Deal per listing can be at agreed, license_transfer or closed; other open deals auto-cancel; the database enforces it with a unique index on listing_id | One committed buyer; clear path for the rest |
| 2026-12-22 | After an agreed Deal is cancelled, buyers whose deals were auto-cancelled may send a new inquiry | Deals fall through; keep the listing open |
| 2026-12-22 | Material edit (verified → pending) freezes open deals, like suspension | No deal changes on unreviewed data |
| 2026-12-22 | Admin can suspend a verified listing: hidden, reveal blocked, deals frozen; restore → verified; end → rejected (deals cancelled, pending inquiries rejected) | Stop a problem before a final decision |
| 2026-12-22 | Seller verification revoked: all seller listings → suspended, reveal blocked, deals frozen; restore → verified | An unverified seller cannot show listings |
| 2026-12-22 | Buyer verification revoked: reveal blocked, no new inquiries or viewings, open deals cancelled, pending inquiries rejected | An unverified buyer stops at once |
| 2026-12-22 | Free text (summary, inquiry message, viewing note) checked for phone, email, WhatsApp and link patterns, Arabic digits (٠١٠) and digits split by spaces or symbols; Admin review is the backup | Catch leaks before they reach the other side |
| 2026-12-22 | Documents and photos in private storage, served only by an authorized endpoint; photos lose metadata (GPS) at upload; random file names | Sensitive files; metadata is a side door |
| 2026-12-22 | Listing and Deal state machines as approved in Phase 0 | Clear, testable rules |
| 2026-12-22 | AI is a separate module that calls the service layer with the user's context; no direct access to private data; evals first | Safe extension point |
| 2026-12-23 | Account type (buyer/seller/both) is a display-only preference stored on the user; permissions still come from Verification. New users choose at registration; existing users are asked once. Both accounts get a mode switcher in the header. Direct URLs outside the active mode show a clear message and a switch or profile link; open deals and inquiries are never hidden and trigger a notice. | One person may be both buyer and seller; UI must not block access to open items. |
| 2026-12-22 | One error format: {"error": {"code", "message", "details"}}, no stack traces, no input echo | Consistent and safe errors from day one |
| 2026-12-22 | Brand tokens (dark theme): Jet black #0B0B0C background, White #FFFFFF text, Smoke gray #8A8D93 secondary text and borders on black only, Cherry red #C8102E primary buttons with white text and accents; errors use an icon and a message, not red alone | Readable contrast; red is never the only error signal |
| 2026-12-22 | Brand tokens replaced by owner request (light theme): Olive #4F5330 background/primary and text, Bone #EEE7D7 background, Cyan #19D3E6 accent used only on olive surfaces (header, hero, footer, badges) because cyan on bone has weak contrast. Errors stay icon + message, never color alone. Supersedes the Jet/Smoke/Cherry/White row. | Owner chose a new palette; contrast checked per pair. Design tokens live in `frontend/src/app/globals.css`. |
| 2026-12-22 | UI redesign tokens: Olive #4F5330 = headings, header, primary buttons (bone text); Bone #EEE7D7 = page background; Cyan #19D3E6 = rare accent only on olive surfaces (verified badge dot, focus ring on dark) and as a fill with Ink text; Ink #1A1C10 = body text and text on cyan. Never cyan text or thin cyan borders on bone. Focus ring: olive on bone, cyan on dark surfaces. No raw hex in components, no gradients or glow effects. Errors use icon + message. Design tokens and components live in `frontend/src/app/globals.css`; shared UI kit in `frontend/src/components/` (PageState, Progress, ConfirmDialog, Toast, AdminNav). Pages use the full browser width with fluid gutters. | Readability and a calm, credible look for a high-value decision; one source of truth for colors. |
| 2026-12-22 | Every edit of a verified listing is a material edit (back to pending, open deals frozen) | Safest simple rule until the material-edit question is answered (ASSUMPTIONS #6) |
| 2026-12-22 | One active inquiry per buyer per listing: partial unique index on (listing_id, buyer_id) where status is pending, approved or blocked | Database enforces the rule, not only code |
| 2026-12-22 | Cancelling a deal sets its inquiry to withdrawn; closing a deal sets the listing to sold and rejects pending inquiries | Frees the buyer to send a new inquiry after an auto-cancel; ends open inquiries on sold listings |
| 2026-12-23 | Brand name is عُهدة (Ohda); tagline "بيع وشراء بثقة" | Owner choice; shown in header, footer, login and metadata. |
| 2026-12-23 | Hero animation: ThreeUI Condensation (MIT, Canvas 2D), very subtle, behind content, olive/bone/cyan recolor, lazy-loaded on landing only, static fallback for reduced motion and weak devices, pauses off screen | Adds a living background without layout shift or heavy assets; no Pro or remote assets. |
