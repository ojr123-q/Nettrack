# Nettrack brand pack

Everything here is yours to use: website, Instagram, Facebook, email signature, invoices.

## Files
| File | Use it for |
|---|---|
| `nettrack-icon.svg` | The master logo icon (any size, sharp). Give this to a printer or designer. |
| `nettrack-icon-1024.png` | App icon, Google Business Profile logo |
| `nettrack-instagram-profile.png` | Instagram / Facebook / LinkedIn profile picture (1080×1080) |
| `nettrack-logo.png` | Logo with name, on white: letterheads, invoices, email signature |
| `nettrack-logo-white.png` | Logo with name, on purple: social banners, slides |

The website's own icons (browser tab, phone home screen, link previews) are already built in.
To change the logo, edit `src/app/icon.svg` and run `node scripts/make-brand-images.js` to remake all the images.

## Colours
| Name | Hex | Use |
|---|---|---|
| Nettrack purple | `#7c3aed` | Buttons, links, highlights |
| Deep purple | `#6d28d9` | The word "track", hover states |
| Ink | `#1f1147` | The word "Net", headings |
| Lavender | `#f5f3ff` | Soft backgrounds |

**Font:** the site uses the phone's or computer's own system font (clean and fast). For Canva graphics, use **Inter** (Bold or ExtraBold for headlines). It's free and looks the same.

## The message, in one line
> **Couples book whoever replies first. Make it you.**

The short version, for a bio: *"Every wedding enquiry answered in under 2 minutes, in your voice. Done for you."*

## Adding real photos to the website
The "Made for wedding suppliers" section shows a drawn icon for each type of supplier. Add a real photo and it replaces the icon automatically:

1. Get a landscape photo (wider than tall, ideally 1200×900 or bigger) for any of: `dj`, `band`, `photographer`, `florist`, `videographer`, `cake`.
2. Name it exactly that, e.g. `band.jpg` (`.jpg`, `.png` or `.webp`), and put it in the `public/photos/` folder on GitHub (open the folder → **Add file → Upload files**).
3. Redeploy the site. Done.

**Where to get photos:**
- **Best:** your venue. Take photos of real suppliers at work (the band mid-song, the florist setting up). They look genuine because they are. ⚠ Ask the supplier, and anyone recognisable in the photo, for written permission (a text saying "yes, happy for you to use it on your website" is fine). Don't show couples' faces unless they've agreed.
- **Free stock photos:** unsplash.com and pexels.com (search "wedding band", "wedding florist"). Their licences allow use on websites with no payment. Download the large size.
- **Never** take photos from other suppliers' websites or Instagram without permission (copyright).
