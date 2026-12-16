# Branded login emails (Supabase)

Supabase sends the "log in" emails. By default they're plain and say "Supabase". Paste these in so they look like Nettrack.

**Where:** Supabase → **Authentication → Emails** (or **Email Templates**). Do it for both **Magic Link** and **Confirm signup**.
Paste the **Subject** into the subject box, and the **Body** into the message box (switch it to the source/HTML view if there's a toggle). Press **Save**.

The link must stay exactly as written: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email`.

---

## Magic Link

**Subject:** `Your Nettrack login link`

**Body:**
```html
<div style="background:#f5f3ff;padding:32px 16px;font-family:-apple-system,'Segoe UI',Roboto,Arial,sans-serif;">
  <div style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:16px;padding:32px;">
    <img src="{{ .SiteURL }}/icon-192.png" width="48" height="48" alt="Nettrack" style="display:block;border-radius:12px;">
    <h1 style="font-size:22px;color:#1f1147;margin:20px 0 8px;">Log in to Nettrack</h1>
    <p style="font-size:16px;line-height:1.5;color:#374151;margin:0 0 24px;">Tap the button to log in. The link works once and expires in an hour.</p>
    <a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email"
       style="display:inline-block;background:#7c3aed;color:#ffffff;text-decoration:none;font-weight:600;font-size:16px;padding:14px 24px;border-radius:12px;">Log in</a>
    <p style="font-size:13px;line-height:1.5;color:#6b7280;margin:24px 0 0;">Didn't ask for this? You can ignore this email. Nobody can log in without the link.</p>
  </div>
</div>
```

## Confirm signup

**Subject:** `Welcome to Nettrack: confirm your email`

**Body:**
```html
<div style="background:#f5f3ff;padding:32px 16px;font-family:-apple-system,'Segoe UI',Roboto,Arial,sans-serif;">
  <div style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:16px;padding:32px;">
    <img src="{{ .SiteURL }}/icon-192.png" width="48" height="48" alt="Nettrack" style="display:block;border-radius:12px;">
    <h1 style="font-size:22px;color:#1f1147;margin:20px 0 8px;">Welcome to Nettrack</h1>
    <p style="font-size:16px;line-height:1.5;color:#374151;margin:0 0 24px;">Tap the button to confirm your email and log in for the first time. The link expires in an hour.</p>
    <a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email"
       style="display:inline-block;background:#7c3aed;color:#ffffff;text-decoration:none;font-weight:600;font-size:16px;padding:14px 24px;border-radius:12px;">Confirm and log in</a>
    <p style="font-size:13px;line-height:1.5;color:#6b7280;margin:24px 0 0;">Didn't sign up? You can ignore this email.</p>
  </div>
</div>
```
