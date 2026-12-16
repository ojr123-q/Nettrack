/**
 * UK phone numbers: tidying them up and checking them.
 *
 * Phone numbers arrive written every which way ("07700 900123",
 * "+44 (0)7700 900123"). We store and compare them in one standard form,
 * "+447700900123", so the same person is always recognised.
 *
 * ukMobile() MUST give the same answer as the database function
 * public.uk_mobile() (see the Phase 4 migration); a test checks they agree.
 */

/** A UK mobile in +447... form, or null if it isn't one (landlines can't get texts). */
export function ukMobile(p: string | null | undefined): string | null {
  const d = (p ?? "").replace(/[^0-9+]/g, "");
  if (/^07\d{9}$/.test(d)) return "+44" + d.slice(1);
  if (/^\+447\d{9}$/.test(d)) return d;
  if (/^447\d{9}$/.test(d)) return "+" + d;
  if (/^00447\d{9}$/.test(d)) return "+" + d.slice(2);
  if (/^\+4407\d{9}$/.test(d)) return "+44" + d.slice(4);
  return null;
}

/** Any UK number (mobile or landline) in +44... form, or null. */
export function ukPhone(p: string | null | undefined): string | null {
  const d = (p ?? "").replace(/[^0-9+]/g, "");
  let national: string | null = null;
  if (/^0\d{9,10}$/.test(d)) national = d.slice(1);
  else if (/^\+44\d{9,10}$/.test(d)) national = d.slice(3);
  else if (/^44\d{9,10}$/.test(d)) national = d.slice(2);
  else if (/^0044\d{9,10}$/.test(d)) national = d.slice(4);
  else if (/^\+440\d{9,10}$/.test(d)) national = d.slice(4);
  if (!national || national.startsWith("0")) return null;
  return "+44" + national;
}

/** "+447700900123" -> "07700 900123" (how people in the UK write numbers). */
export function displayPhone(p: string | null | undefined): string {
  if (!p) return "";
  if (/^\+44\d{9,10}$/.test(p)) {
    const n = "0" + p.slice(3);
    return n.length === 11 ? `${n.slice(0, 5)} ${n.slice(5)}` : n;
  }
  return p;
}

/** Twilio sends this (or nothing) when the caller hid their number. */
export function isWithheld(p: string | null | undefined): boolean {
  const v = (p ?? "").trim().toLowerCase();
  return !v || v === "anonymous" || v === "unknown" || v === "restricted" || v === "private" || v === "+266696687";
}

/**
 * Words that mean "stop texting me". Matched against the WHOLE text (ignoring
 * case, spaces and full stops), so "Stop" counts but "don't stop the music" doesn't.
 */
const STOP_WORDS = ["stop", "stopall", "unsubscribe", "cancel", "end", "quit", "optout", "opt out", "stop please", "please stop"];
export function isStopMessage(text: string): boolean {
  const t = text.trim().toLowerCase().replace(/[.!\s]+$/g, "").replace(/\s+/g, " ");
  return STOP_WORDS.includes(t);
}

/** What to call an enquiry on screen: the couple's name, or the caller's number for a missed call or text. */
export function coupleLabel(e: { couple_name: string | null; phone?: string | null }): string {
  if (e.couple_name?.trim()) return e.couple_name;
  if (e.phone) return `Caller ${displayPhone(e.phone)}`;
  return "Unknown couple";
}
