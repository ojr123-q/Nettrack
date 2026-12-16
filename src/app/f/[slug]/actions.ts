"use server";
import { formToObject } from "@/lib/enquiry-input";
import { submitPublicEnquiry, type PublicResult } from "@/lib/public-enquiry";

export async function submitFormAction(slug: string, _: PublicResult | null, form: FormData): Promise<PublicResult> {
  return submitPublicEnquiry(slug, formToObject(form));
}
