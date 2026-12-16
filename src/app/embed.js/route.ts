/**
 * The one-line embed for suppliers' websites:
 *   <script src="https://YOUR-APP/embed.js" data-client="their-slug" async></script>
 * It drops the enquiry form (in a frame) exactly where the line is pasted.
 */
import { env } from "@/lib/env";

export function GET() {
  const origin = env.appUrl;
  const js = `(function(){
  var s = document.currentScript; if (!s) return;
  var slug = s.getAttribute("data-client"); if (!slug) return;
  var f = document.createElement("iframe");
  f.src = ${JSON.stringify(origin)} + "/f/" + encodeURIComponent(slug) + "?embed=1";
  f.title = "Wedding enquiry form";
  f.style.cssText = "width:100%;border:0;min-height:640px;background:transparent";
  f.setAttribute("loading", "lazy");
  s.parentNode.insertBefore(f, s.nextSibling);
  window.addEventListener("message", function(e){
    if (e.origin !== ${JSON.stringify(origin)} || !e.data || !e.data.nettrackHeight) return;
    if (e.source === f.contentWindow) f.style.height = (e.data.nettrackHeight + 8) + "px";
  });
})();`;
  return new Response(js, {
    headers: { "content-type": "application/javascript; charset=utf-8", "cache-control": "public, max-age=300" },
  });
}
