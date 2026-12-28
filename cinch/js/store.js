/* The one thing Lassofish sells: the season's Premium track.
   Apple's StoreKit 2 checks every purchase's signature on the phone. Google's billing service answers for the signed-in account.
   The store is asked again at every launch and is always believed over what the phone remembers. The memory is only for playing offline.
   In a browser there is no store, so nothing can be bought and nothing pretends to be. */
(function (root) {
  'use strict';
  const KEY = 'lassofish.owned', ID = root.Meta.SEASON.product, C = root.Capacitor, app = !!(C && C.isNativePlatform && C.isNativePlatform()), P = app && C.Plugins ? C.Plugins.NativePurchases : null, ios = app && C.getPlatform && C.getPlatform() === 'ios';
  let owned = false, price = '', busy = false, tell = () => {};
  const wait = (p, ms) => new Promise((y, n) => { const t = setTimeout(() => n(new Error('timeout')), ms); p.then(v => { clearTimeout(t); y(v); }, e => { clearTimeout(t); n(e); }); });
  try { owned = !!P && localStorage.getItem(KEY) === ID; } catch (e) { /* blocked storage */ }
  function set(v) { if (owned === v) return; owned = v; try { v ? localStorage.setItem(KEY, ID) : localStorage.removeItem(KEY); } catch (e) { /* asked again next time */ } tell(); }
  const good = t => !!t && t.productIdentifier === ID && !t.revocationDate && !t.verificationError && (ios || t.purchaseState === '1' || t.purchaseState === 1 || t.purchaseState === 'PURCHASED');
  async function check() { // true or false from the store; throws when the store cannot be reached
    const r = await wait(P.getPurchases(ios ? { onlyCurrentEntitlements: true } : { productType: 'inapp' }), 15000); if (!r || !Array.isArray(r.purchases)) throw new Error('no answer'); const v = r.purchases.some(good); set(v); return v;
  }
  const Shop = root.Shop = {
    get can() { return !!P; }, get owned() { return owned; }, get price() { return price; }, get busy() { return busy; }, onchange(f) { tell = f; },
    async start() { // price and ownership, asked for quietly
      if (!P) return; try { const r = await wait(P.getProducts({ productIdentifiers: [ID], productType: 'inapp' }), 15000), p = (r.products || []).find(q => q.identifier === ID); if (p && p.priceString) { price = p.priceString; tell(); } } catch (e) { /* offline: the pass screen says so */ }
      try { await check(); } catch (e) { /* offline: keep what is remembered */ }
      if (P.addListener) try { P.addListener('transactionUpdated', () => { check().catch(() => {}); }); } catch (e) { /* older system */ }
    },
    async buy() { // 'owned', 'closed', 'waiting' or 'failed'
      if (!P || busy) return 'failed'; if (owned) return 'owned'; busy = true;
      try { const t = await P.purchaseProduct({ productIdentifier: ID, productType: 'inapp', isConsumable: false }); if (good(t)) { set(true); return 'owned'; } return (await check()) ? 'owned' : 'waiting'; } // a parent may still have to approve it
      catch (e) { const m = e ? [e.message, e.code].join(' ') : ''; if (/cancel/i.test(m)) return 'closed'; if (/pending|defer/i.test(m)) return 'waiting'; try { if (await check()) return 'owned'; } catch (x) { /* offline */ } return 'failed'; } finally { busy = false; }
    },
    async restore() { // 'owned', 'none' or 'failed'
      if (!P || busy) return 'failed'; busy = true; try { await wait(P.restorePurchases(), 60000); return (await check()) ? 'owned' : 'none'; } catch (e) { return 'failed'; } finally { busy = false; }
    }
  };
  Object.freeze(Shop);
})(window);
