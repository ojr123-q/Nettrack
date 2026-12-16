/**
 * Checking the details a couple (or you) typed in, before saving.
 * Used by the website form, the JSON endpoint and manual entry.
 */
import { z } from "zod";

const optionalText = (max: number) =>
  z.string().trim().max(max).optional().nullable().transform((v) => (v ? v : null));

export const EnquiryInput = z.object({
  couple_name: z.string().trim().min(1, "Please tell us your names.").max(120),
  email: z.string().trim().toLowerCase().email("Please enter a valid email address.").max(200),
  phone: optionalText(40),
  wedding_date: z
    .string().trim().optional().nullable()
    .transform((v) => (v ? v : null))
    .refine((v) => v === null || /^\d{4}-\d{2}-\d{2}$/.test(v), "Please choose a wedding date."),
  venue: optionalText(200),
  guest_count: z
    .union([z.string(), z.number()]).optional().nullable()
    .transform((v) => (v === null || v === undefined || v === "" ? null : Number(v)))
    .refine((v) => v === null || (Number.isInteger(v) && v >= 0 && v < 5000), "Guest count should be a number."),
  budget: optionalText(100),
  message: z.string().trim().max(5000).optional().nullable().transform((v) => (v ? v : null)),
});
export type EnquiryInput = z.infer<typeof EnquiryInput>;

/** Turn a FormData into a plain object for EnquiryInput.safeParse */
export function formToObject(form: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of form.entries()) if (typeof v === "string") out[k] = v;
  return out;
}

/** First problem as a friendly sentence. */
export function firstError(err: z.ZodError): string {
  return err.issues[0]?.message ?? "Please check the form.";
}
