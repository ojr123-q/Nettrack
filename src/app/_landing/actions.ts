"use server";
import { formToObject } from "@/lib/enquiry-input";
import { submitDemoRequest, type DemoResult } from "@/lib/demo";

export async function demoAction(_: DemoResult | null, form: FormData): Promise<DemoResult> {
  return submitDemoRequest(formToObject(form));
}
