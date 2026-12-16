/** One-click unsubscribe used by Gmail/Outlook's built-in "Unsubscribe" button. */
import { unsubscribe } from "@/lib/engine";
import { env } from "@/lib/env";
import { verifyToken } from "@/lib/tokens";

export async function POST(_: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const payload = verifyToken(token, env.appSecret);
  if (!payload || payload.t !== "unsub") return new Response("Invalid link", { status: 400 });
  await unsubscribe(payload.c, payload.e);
  return new Response("You have been unsubscribed.", { status: 200 });
}
