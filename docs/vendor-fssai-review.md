# Vendor FSSAI check in qlockit.in's existing approval — developer spec

**Owner request (December 2026):** vendors log in and create their account on the Qlockit website. Sign-up must collect the **FSSAI licence number and FSSAI certificate (PDF)**. The PDF is stored privately, and the admin checks it before the store goes live.

**What qlockit.in has today:** qlockit.in keeps vendors in its own database (the records behind `https://qlockit.in/api/vendors`, with fields such as `id`, `outletName`, `vendorType`, `address`). The Admin Portal already has an **approve step** for new vendors. qlockit.in does **not** collect FSSAI yet.

**So this is an extension, not a new system.** Add FSSAI to the existing vendor record, the existing sign-up form and the existing approve step. Do not create a second vendor table or a second approval flow. (The Supabase project in `mobile/supabase/` is not qlockit.in's database, so don't use its SQL here.)

The website preview already shows the screens: `website/demo/vendor-login.html` and `website/demo/vendor-register.html`.

## 1. Add to the existing vendor record

| Field (name it in qlockit.in's own style) | Type | Notes |
| --- | --- | --- |
| `fssaiNumber` | text, unique | Exactly 14 digits. One licence for one outlet. |
| `fssaiCertificate` | file reference | Path or key in **private** storage. Never a public URL. |
| `fssaiStatus` | `pending` / `approved` / `rejected` | Set to `pending` on every upload. |
| `fssaiRejectReason` | text | Required when rejected. |
| `fssaiSubmittedAt` | date and time | |
| `fssaiReviewedAt`, `fssaiReviewedBy` | date and time, admin id | |

Keep earlier certificates when a vendor re-uploads, so the review history is complete.

## 2. Sign-up form (`/auth/register?vendor=true`)

Keep every current field. Add an **FSSAI licence** section:

- **FSSAI licence number:** required, 14 digits; refuse a number another outlet already uses.
- **Upload FSSAI certificate:** required, PDF only, up to 5 MB. Check on the server that the file really is a PDF (its first bytes are `%PDF`), not just that its name ends in `.pdf`.
- After **Create Account**, the vendor lands on the screen your current approve step already uses, with: "Your FSSAI certificate is under review. We'll notify you once your store is approved."

## 3. Vendor login (`/vendor/login`)

No change to the form. After sign-in:

- **Waiting for approval:** your current "pending" screen, with a line about the FSSAI check.
- **FSSAI rejected:** show the admin's reason and an **Upload new certificate** button, which sets the status back to pending.
- **Approved:** `/vendor/dashboard`, as today.

## 4. Admin Portal: extend the existing approve step

In the page where the admin approves new vendors, add:

- the **FSSAI number**, with a link to check it on the FSSAI licence search (FoSCoS);
- a **View certificate** button that opens the PDF through a short-lived signed link (for example, valid for 5 minutes);
- **Approve** is allowed only after a certificate is uploaded, and it approves the store and the FSSAI check together;
- **Reject (FSSAI)** needs a reason, for example "Certificate unreadable", "Name does not match outlet" or "Licence expired". The vendor is notified by SMS or email and can upload again.

Only admins can change `fssaiStatus` or approve a store, and the server must check this. A vendor must never be able to approve themselves.

## 5. Vendors who are already live

Stores approved before this change (for example, Tokyo & Fusion) have no FSSAI on file.

- Show a banner in their dashboard: "Please add your FSSAI licence number and certificate by <date>."
- Use the same upload, which puts the store in the admin's review list. **Keep the store live while the review is pending.**
- The owner decides what happens if a vendor misses the date, for example pausing new orders until the upload is approved.

## 6. Website, once this is live

To let the website's own vendor pages work for real, qlockit.in needs to let the website's domain call these sign-up and login requests (CORS). Use HTTPS only and limit how often each one can be tried. Until then, the website's vendor pages are previews, and real sign-in stays at `qlockit.in/vendor/login`.

## 7. Acceptance checks

- Sign-up without an FSSAI number or PDF is refused, with a clear message.
- A non-PDF file, or one over 5 MB, is refused.
- A new store is not visible to customers and can't take orders until approved.
- Only that vendor and admins can open the certificate, and only through a short-lived link.
- Approve and Reject work, the vendor is told either way, and a rejected vendor can upload again.
- The same FSSAI number can't be used for two outlets.
- Stores that are already live see the banner and stay live while their certificate is being reviewed.
