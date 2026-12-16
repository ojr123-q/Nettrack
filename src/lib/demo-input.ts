/** Checking the "Book a free demo" form (kept separate so it can be tested). */
import { z } from "zod";
import { BUSINESS_TYPES } from "./types";

export const DemoInput = z.object({
  name: z.string().trim().min(1, "Please tell us your name.").max(120),
  business_name: z.string().trim().min(1, "Please tell us your business name.").max(160),
  business_type: z.string().trim().max(40).optional().nullable()
    .transform((v) => (v && v in BUSINESS_TYPES ? v : null)),
  email: z.string().trim().toLowerCase().email("Please enter a valid email address.").max(200),
  phone: z.string().trim().max(40).optional().nullable().transform((v) => v || null),
  message: z.string().trim().max(2000).optional().nullable().transform((v) => v || null),
});
