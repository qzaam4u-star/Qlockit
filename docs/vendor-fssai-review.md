# Vendor sign-up with FSSAI, and admin review — developer spec for qlockit.in

Owner request (December 2026): vendors should log in and create their account **on the Qlockit website**. Sign-up must collect the **FSSAI licence number and the FSSAI certificate (PDF)**. The PDF is stored privately, and the Qlockit admin reviews it before the vendor can start selling.

The website (`website/`) is static. It cannot check passwords or store files, so the accounts, the PDF and the review all have to live on qlockit.in's server. This spec is for the qlockit.in developer. The website preview already has the screens: `demo/vendor-login.html` and `demo/vendor-register.html`.

## 1. Vendor sign-up (`/auth/register?vendor=true`)

Keep qlockit.in's current fields and add the FSSAI section:

| Field | Rule |
| --- | --- |
| Full name, email, 10-digit mobile, vendor type, outlet name, average prep time, address | As today. |
| **FSSAI licence number** | Required. Exactly 14 digits. Unique: one licence for one outlet. |
| **FSSAI certificate** | Required. PDF only, up to 5 MB. Check the file's first bytes are `%PDF`, not just the file name. |
| GSTIN | Asked only when "Do you have GST?" is ticked. 15 characters, standard GSTIN pattern. |
| Referral code | Optional, as today. |
| Password and confirm password | As today. |
| Agree to Terms and Privacy | Required. |

After **Create Account**:

1. Create the vendor account and the outlet with `fssai_status = 'pending'` and the outlet **not approved** (`is_approved = false`), so customers cannot see it.
2. Upload the PDF to a **private** storage bucket (never a public URL).
3. Show: "Thanks! Your FSSAI certificate is under review. We'll notify you once your store is approved, usually within 1–2 working days."

## 2. Vendor login (`/vendor/login`)

- Fields as today: merchant email or mobile number, password, Forgot Password, Sign In, "Register your store here".
- After sign-in:
  - **pending:** show a "Your store is under review" screen. No orders and no menu publishing yet; editing the profile and menu draft is fine.
  - **rejected:** show the admin's reason and a button to **upload a new certificate**, which sets the status back to pending.
  - **approved:** go to the vendor's own `/vendor/dashboard`, as today.

## 3. Admin: Vendor approvals (Admin Portal)

A new page that lists vendors with `fssai_status = 'pending'`, oldest first.

| Column or action | Detail |
| --- | --- |
| Outlet, owner, mobile, email, address, submitted on | From the sign-up. |
| FSSAI number | With a link to verify it on the FSSAI licence search (FoSCoS). |
| **View certificate** | Opens the PDF using a short-lived signed URL (for example, valid for 5 minutes). Never a public link. |
| **Approve** | Sets `fssai_status = 'approved'` and `is_approved = true`, and records who reviewed it and when. Notifies the vendor by SMS, email or both. |
| **Reject** | A reason is required, for example "Certificate unreadable", "Name does not match outlet" or "Licence expired". Sets `fssai_status = 'rejected'` and notifies the vendor with the reason. |

Also add a filter for Approved and Rejected, and show the history of each review.

## 4. Data and storage

If qlockit.in uses the Supabase project in `mobile/supabase/`, this is the change. Otherwise, use the same fields in qlockit.in's own database.

```sql
alter table public.restaurants
  add column fssai_number text unique check (fssai_number ~ '^\d{14}$'),
  add column fssai_certificate_path text,          -- path inside the private bucket
  add column fssai_status text not null default 'pending'
    check (fssai_status in ('pending', 'approved', 'rejected')),
  add column fssai_reject_reason text,
  add column fssai_submitted_at timestamptz,
  add column fssai_reviewed_at timestamptz,
  add column fssai_reviewed_by uuid references public.profiles (id);

-- Private bucket: PDFs only, 5 MB.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fssai-certificates', 'fssai-certificates', false, 5242880, array['application/pdf'])
on conflict (id) do nothing;

-- Files are stored as <restaurant_id>/<timestamp>.pdf.
create policy "fssai: owner upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'fssai-certificates' and public.is_owner((storage.foldername(name))[1]));
create policy "fssai: owner or admin read" on storage.objects for select to authenticated
  using (bucket_id = 'fssai-certificates'
         and (public.is_owner((storage.foldername(name))[1]) or public.is_admin()));
```

- Only an admin may change `fssai_status`, `fssai_reviewed_*` and `is_approved`. Do this through a `security definer` function that checks `public.is_admin()`, as the other admin actions do. A vendor must never be able to approve themselves.
- On upload, set `fssai_status = 'pending'` and `fssai_submitted_at = now()`.
- Keep old certificates when a vendor re-uploads. Do not delete them, so the review history stays complete.

## 5. Website after this is live

When qlockit.in's sign-up and login can take requests from the website, the website's vendor login and create-account pages can send to them directly. That needs CORS for the website's domain, plus HTTPS-only, rate-limited endpoints. Vendors then never leave the website. Until then, the website's vendor pages are previews and the real sign-in stays on `qlockit.in/vendor/login`.

## 6. Acceptance checks

- Sign-up without an FSSAI number or PDF is refused, with a clear message.
- A non-PDF file, or one over 5 MB, is refused.
- A new vendor cannot be seen by customers and cannot take orders until approved.
- The certificate can't be opened without being signed in as that vendor or an admin.
- Approve and Reject work, the vendor is told, and a rejected vendor can upload again.
- The same FSSAI number can't be used for two outlets.
