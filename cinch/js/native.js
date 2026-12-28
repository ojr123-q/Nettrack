/* Bridge to the phone. In the store build Capacitor injects plugins; in a browser every call has a web fallback.
   Ads and purchases exist only if a provider registers itself as window.CinchAds = { ready(), show(placement) -> Promise<boolean> }.
   With no provider the game shows no offers at all. */
(function (root) {
  'use strict';
  const cap = root.Capacitor && root.Capacitor.isNativePlatform && root.Capacitor.isNativePlatform() ? root.Capacitor.Plugins || {} : {};
  const quiet = p => { try { p && p.catch && p.catch(() => {}); } catch (e) { /* ignore */ } };
  root.Native = {
    isApp: !!(root.Capacitor && root.Capacitor.isNativePlatform && root.Capacitor.isNativePlatform()),
    canBuzz: !!(cap.Haptics || navigator.vibrate && /Android/i.test(navigator.userAgent)),
    owns(id) { const s = root.CinchStore; try { return !!(s && s.owns(id)); } catch (e) { return false; } }, // real store purchases, never stored in the save
    buzz(p) {
      if (cap.Haptics) { const n = Array.isArray(p) ? p.reduce((a, b) => a + b, 0) : p; quiet(cap.Haptics.impact({ style: n > 60 ? 'HEAVY' : n > 14 ? 'MEDIUM' : 'LIGHT' })); }
      else if (navigator.vibrate) try { navigator.vibrate(p); } catch (e) { /* unsupported */ }
    },
    ads() { const a = root.CinchAds; try { return a && a.ready() ? a : null; } catch (e) { return null; } },
    mirror(k, v) { if (cap.Preferences) quiet(cap.Preferences.set({ key: k, value: v })); }, // WebView storage can be evicted; native storage is not
    async restore(k) { if (!cap.Preferences) return null; try { return (await cap.Preferences.get({ key: k })).value; } catch (e) { return null; } },
    keep: cap.Keep ? { // a copy in the player's own iCloud. Android has its own backup of the whole app
      async get() { try { return (await cap.Keep.get()).value || ''; } catch (e) { return ''; } }, set(v) { quiet(cap.Keep.set({ value: v })); }, on(f) { cap.Keep.addListener('change', r => f(r && r.value || '')); }
    } : null,
    async share(text, blob) { // resolves 'shared', 'copied' or 'manual'
      const gone = e => e && /abort|cancel/i.test(e.name + e.message);
      try {
        if (blob && navigator.canShare) { const f = new File([blob], 'lassofish.png', { type: 'image/png' }); if (navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], text }); return 'shared'; } }
      } catch (e) { if (gone(e)) return 'closed'; }
      try { // inside the Android app the web share sheet cannot take pictures, so the print goes through a cached file
        if (blob && cap.Share && cap.Filesystem) {
          const data = await new Promise((y, n) => { const r = new FileReader(); r.onload = () => y(r.result); r.onerror = n; r.readAsDataURL(blob); });
          const { uri } = await cap.Filesystem.writeFile({ path: 'lassofish.png', data, directory: 'CACHE' }); await cap.Share.share({ text, files: [uri] }); return 'shared';
        }
      } catch (e) { if (gone(e)) return 'closed'; }
      try { if (cap.Share) { await cap.Share.share({ text }); return 'shared'; } } catch (e) { if (gone(e)) return 'closed'; }
      try { await navigator.clipboard.writeText(text); return 'copied'; } catch (e) { return 'manual'; }
    },
    life(hide, show, back) {
      document.addEventListener('visibilitychange', () => document.hidden ? hide() : show()); addEventListener('pagehide', hide); addEventListener('blur', () => { if (this.isApp) hide(); });
      if (cap.App) { cap.App.addListener('appStateChange', s => s.isActive ? show() : hide()); cap.App.addListener('backButton', () => { if (!back()) cap.App.exitApp(); }); }
    }
  };
})(window);
