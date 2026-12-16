/**
 * For suppliers who want their OWN website form: POST the fields as JSON
 * (or a normal form post) to /api/enquiries/<slug>.
 */
import { submitPublicEnquiry } from "@/lib/public-enquiry";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "content-type",
};

export function OPTIONS() {
  return new Response(null, { status: 204, headers: cors });
}

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  let raw: Record<string, unknown> = {};
  try {
    const type = request.headers.get("content-type") ?? "";
    if (type.includes("application/json")) raw = await request.json();
    else raw = Object.fromEntries((await request.formData()).entries());
  } catch {
    return Response.json({ ok: false, error: "Could not read the form." }, { status: 400, headers: cors });
  }
  const result = await submitPublicEnquiry(slug, raw);
  return Response.json(result, { status: result.ok ? 200 : 400, headers: cors });
}
