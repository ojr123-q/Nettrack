// Can every pond's own goal really be earned by playing?  node test/goals.js
const { play, C } = require('./hands.js'); let bad = 0;
for (const p of C.POND) { let use = 0; for (let i = 0; i < 12; i++) use += play(i * 7919 + 3, i % 2 ? { near: 85 } : { k: 6 }, 85, 50, 420, { pond: p.id }).stats.use; const low = use < (p.id === 'volcano' ? 1 : 3); if (low) bad++; console.log(low ? 'FAIL' : 'ok  ', p.id, (use / 12).toFixed(1), 'a run'); }
console.log(`goals: ${C.POND.length - bad} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
