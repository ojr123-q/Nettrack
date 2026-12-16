/**
 * "Who it's for" cards. Each card shows a real photo if you add one to
 * public/photos/ with the matching name (e.g. public/photos/band.jpg),
 * otherwise a drawn icon. See docs/brand/photos.md.
 */
import fs from "node:fs";
import path from "node:path";

type Kind = "dj" | "band" | "photographer" | "florist" | "videographer" | "cake";

const TYPES: { kind: Kind; title: string; line: string }[] = [
  { kind: "dj", title: "DJs", line: "Reply while you're mid-set." },
  { kind: "band", title: "Bands", line: "Every enquiry answered, even on tour." },
  { kind: "photographer", title: "Photographers", line: "Keep shooting. We'll keep replying." },
  { kind: "florist", title: "Florists", line: "Hands full of stems? Covered." },
  { kind: "videographer", title: "Videographers", line: "No more lost leads while you edit." },
  { kind: "cake", title: "Cakes & catering", line: "Quotes out fast, follow-ups sorted." },
];

/** Simple line drawings (24×24), drawn in the brand colour. */
function Icon({ kind }: { kind: Kind }) {
  const p = { fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  switch (kind) {
    case "dj": // turntable
      return <svg viewBox="0 0 24 24" {...p}><rect x="2.5" y="5" width="19" height="14" rx="2.5" /><circle cx="10" cy="12" r="4.5" /><circle cx="10" cy="12" r="1" /><path d="M17.5 8v6.5l-2.5 1.5" /></svg>;
    case "band": // guitar
      return <svg viewBox="0 0 24 24" {...p}><path d="M14.5 9.5 20 4M18 2.5l3.5 3.5" /><path d="M13 11a3.5 3.5 0 0 0-5-1.5c-1.2.7-1 2-2.5 2.5S2 13 3 17s5 4 6.5 2.5S10 17 11 16s2.4-.6 2.9-2.3A3 3 0 0 0 13 11z" /><circle cx="8.5" cy="15.5" r="1.2" /></svg>;
    case "photographer": // camera
      return <svg viewBox="0 0 24 24" {...p}><path d="M3 8.5A1.5 1.5 0 0 1 4.5 7h3l1.5-2h6l1.5 2h3A1.5 1.5 0 0 1 21 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z" /><circle cx="12" cy="13" r="3.5" /></svg>;
    case "florist": // flower
      return <svg viewBox="0 0 24 24" {...p}><circle cx="12" cy="8" r="2" /><path d="M12 6a2.5 2.5 0 1 1 2.4-3.2A2.5 2.5 0 1 1 16 8a2.5 2.5 0 1 1-1.6 4.4A2.5 2.5 0 1 1 9.6 12.4 2.5 2.5 0 1 1 8 8a2.5 2.5 0 1 1 1.6-5.2A2.5 2.5 0 0 1 12 6z" /><path d="M12 12.5V22M12 18c-2-2.5-4.5-2.5-6-2 .5 2 3 3.5 6 2zM12 16c2-2.5 4.5-2.5 6-2-.5 2-3 3.5-6 2z" /></svg>;
    case "videographer": // video camera
      return <svg viewBox="0 0 24 24" {...p}><rect x="2.5" y="7" width="13" height="10" rx="2" /><path d="m15.5 10.5 6-3v9l-6-3z" /><circle cx="6" cy="10" r=".8" /></svg>;
    case "cake": // tiered cake
      return <svg viewBox="0 0 24 24" {...p}><path d="M7 12h10v4H7zM4.5 16h15v5h-15zM9.5 8h5v4h-5z" /><path d="M12 8V5.5M12 3.5v.01" /></svg>;
  }
}

/** Finds public/photos/<kind>.jpg|jpeg|png|webp if you've added one. */
function photoFor(kind: Kind): string | null {
  for (const ext of ["jpg", "jpeg", "png", "webp"]) {
    if (fs.existsSync(path.join(process.cwd(), "public/photos", `${kind}.${ext}`))) return `/photos/${kind}.${ext}`;
  }
  return null;
}

export function SupplierTypes() {
  return (
    <section className="mx-auto max-w-6xl px-4 py-16">
      <h2 className="text-center text-3xl font-bold">Made for wedding suppliers</h2>
      <p className="mt-2 text-center text-gray-600">You&apos;re busy making someone&apos;s day. We make sure the next couple hears back.</p>
      <div className="mt-10 grid grid-cols-2 gap-4 md:grid-cols-3">
        {TYPES.map((t) => {
          const photo = photoFor(t.kind);
          return (
            <div key={t.kind} className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
              {photo ? (
                // eslint-disable-next-line @next/next/no-img-element -- plain image keeps it simple
                <img src={photo} alt={t.title} className="aspect-[4/3] w-full object-cover" loading="lazy" />
              ) : (
                <div className="flex aspect-[16/10] items-center justify-center bg-gradient-to-br from-brand-50 via-white to-brand-100 text-brand-600 md:aspect-[5/2]">
                  <div className="h-16 w-16 sm:h-20 sm:w-20"><Icon kind={t.kind} /></div>
                </div>
              )}
              <div className="p-4">
                <h3 className="font-bold">{t.title}</h3>
                <p className="mt-1 text-sm text-gray-600">{t.line}</p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
