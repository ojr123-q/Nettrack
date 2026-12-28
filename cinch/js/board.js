/* The world leaderboard for Endless: Game Center on iPhone, Google Play Games on Android.
   Nobody is signed in until they ask for the board. Apple and Google hold the players, their names and the scores. This game has no server and never sees an account.
   Scores made offline wait in the save and are sent the next time the board can be reached. */
(function (root) {
  'use strict';
  const C = root.Capacitor, app = !!(C && C.isNativePlatform && C.isNativePlatform()), P = app && C.Plugins ? C.Plugins.Scores : null, ios = app && !!C.getPlatform && C.getPlatform() === 'ios', KEY = 'lassofish.board';
  let on = false, asked = !P, off = false, inn = false, heard = () => {};
  const wait = (p, ms) => new Promise((y, n) => { const t = setTimeout(() => n(new Error('timeout')), ms); p.then(v => { clearTimeout(t); y(v); }, e => { clearTimeout(t); n(e); }); });
  const known = () => { try { return localStorage.getItem(KEY) === '1'; } catch (e) { return false; } }, know = v => { try { v ? localStorage.setItem(KEY, '1') : localStorage.removeItem(KEY); } catch (e) { /* asked again */ } };
  async function enter() { const r = await wait(P.signIn(), 120000); inn = !!(r && r.signedIn); know(inn); return inn; }
  const Board = root.Board = {
    get can() { return on; }, get asked() { return asked; }, ios, name: ios ? 'Game Center' : 'Google Play Games', onsent(f) { heard = f; },
    async start(best) { // nobody is asked to sign in at launch: only players who joined before are signed in quietly
      if (!P) return; try { on = !!(await wait(P.ready(), 8000)).ready; } catch (e) { on = false; } asked = true; if (on && known()) try { if (await enter()) this.send(best); } catch (e) { /* offline */ }
    },
    async send(best) { // the store keeps each player's best, so sending the same one twice is harmless
      if (!on || !inn || off || !best || !(best.s > 0)) return false; off = true; const b = { s: best.s, t: best.t }; try { await wait(P.submit({ score: b.s, time: b.t }), 20000); heard(b); return true; } catch (e) { return false; } finally { off = false; }
    },
    async top(board, ask) { // 'ok', 'out' (not signed in yet), 'refused' or 'off'
      if (!inn) { if (!ask && !known()) return { state: 'out' }; if (!(await enter())) return { state: ask ? 'refused' : 'out' }; }
      const r = await wait(P.top({ board: board === 'time' ? 'time' : 'score' }), 20000), row = q => ({ rank: +q.rank || 0, name: [...String(q.name || 'Player')].slice(0, 40).join(''), value: +q.value || 0, me: !!q.me }); return { state: 'ok', rows: (r.rows || []).slice(0, 25).map(row), me: r.me ? row(r.me) : null };
    }
  };
})(window);
