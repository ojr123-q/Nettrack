/* The one thing Lassofish sells: the season's Premium track.
   Apple's StoreKit 2 checks every purchase's signature on the phone. Google's billing service answers for the signed-in account.
   The store is asked again at every launch and is always believed over what the phone remembers. The memory is only for playing offline.
   In a browser there is no store, so nothing can be bought and nothing pretends to be. */
(function (root) {
  'use strict';
  const KEY = 'lassofish.owned', ID = root.Meta.SEASON.product, C = root.Capacitor, app = !!(C && C.isNativePlatform && C.isNativePlatform()), P = app && C.Plugins ? C.Plugins.NativePurchases : null, ios = app && C.getPlatform && C.getPlatform() === 'ios';
  let owned = false, price = '', busy = false, asking = !!P, tell = () => {};
  const wait = (p, ms) => new Promise((y, n) => { const t = setTimeout(() => n(new Error('timeout')), ms); p.then(v => { clearTimeout(t); y(v); }, e => { clearTimeout(t); n(e); }); });
  try { owned = !!P && localStorage.getItem(KEY) === ID; } catch (e) { /* blocked storage */ }
  function set(v) { if (owned === v) return; owned = v; try { v ? localStorage.setItem(KEY, ID) : localStorage.removeItem(KEY); } catch (e) { /* asked again next time */ } tell(); }
  const good = t => !!t && t.productIdentifier === ID && !t.revocationDate && !t.verificationError && (ios || t.purchaseState === '1' || t.purchaseState === 1 || t.purchaseState === 'PURCHASED');
  let paid = 0, back = false; // paid: purchases made since launch, so a slow answer from before one cannot undo it
  async function check() { // true or false from the store; throws when the store cannot be reached
    const was = paid, r = await wait(P.getPurchases(ios ? {} : { productType: 'inapp' }), 15000); if (!r || !Array.isArray(r.purchases)) throw new Error('no answer');
    const mine = r.purchases.filter(t => t && t.productIdentifier === ID); if (mine.some(good)) { set(true); return true; }
    // Apple can answer with an empty list to someone who has paid, so on iPhone only a refund it names closes the pass. Google reports an error instead, so its empty list can be believed
    if (was === paid && (!ios || mine.length)) set(false); return owned;
  }
  const Shop = root.Shop = {
    get can() { return !!P; }, get owned() { return owned; }, get price() { return price; }, get busy() { return busy; }, get asking() { return asking; }, onchange(f) { tell = f; },
    async start() { // price and ownership, asked for quietly
      if (!P) return; asking = true; try { const r = await wait(P.getProducts({ productIdentifiers: [ID], productType: 'inapp' }), 15000), p = (r.products || []).find(q => q.identifier === ID); if (p && p.priceString) price = p.priceString; } catch (e) { /* offline: the pass screen says so */ } asking = false; tell();
      try { await check(); } catch (e) { /* offline: keep what is remembered */ }
      if (P.addListener) try { P.addListener('transactionUpdated', () => { check().catch(() => {}); }); } catch (e) { /* older system */ }
    },
    async buy() { // 'owned', 'closed', 'waiting' or 'failed'
      if (!P || busy) return 'failed'; if (owned) return 'owned'; busy = true;
      try { const t = await P.purchaseProduct({ productIdentifier: ID, productType: 'inapp', isConsumable: false }); if (good(t)) { paid++; set(true); return 'owned'; } return (await check()) ? 'owned' : 'waiting'; } // a parent may still have to approve it
      catch (e) { const m = e ? [e.message, e.code].join(' ') : ''; if (/cancel/i.test(m)) return 'closed'; if (/pending|defer/i.test(m)) return 'waiting'; try { if (await check()) return 'owned'; } catch (x) { /* offline */ } return 'failed'; } finally { busy = false; }
    },
    async restore() { // 'owned', 'none' or 'failed'
      if (!P || back) return 'failed'; back = true; try { await wait(P.restorePurchases(), 60000); return (await check()) ? 'owned' : 'none'; } catch (e) { return /cancel/i.test(e && e.message) ? 'closed' : 'failed'; } finally { back = false; }
    }
  };
  Object.freeze(Shop);
})(window);
