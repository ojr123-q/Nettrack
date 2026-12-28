// Connects the Android app to its Google Play Games leaderboards.  npm run set-games -- <project number> <score board ID> <time board ID>
const fs = require('fs'), p = require('path').join(__dirname, '../android/app/src/main/res/values/strings.xml'), [app, score, time] = process.argv.slice(2);
if (!/^\d{6,20}$/.test(app || '') || ![score, time].every(x => /^[A-Za-z0-9_-]{10,40}$/.test(x || '')) || score === time) { console.error('Give the project number and the two leaderboard IDs from Play Console, for example: 123456789012 CgkIabc...AQ CgkIabc...Ag'); process.exit(1); }
let s = fs.readFileSync(p, 'utf8'); for (const [k, v] of [['games_app_id', app], ['games_board_score', score], ['games_board_time', time]]) { const n = s.replace(new RegExp(`(name="${k}"[^>]*>)[^<]*`), `$1${v}`); if (!n.includes(v)) { console.error('Could not find ' + k); process.exit(1); } s = n; }
fs.writeFileSync(p, s); console.log('Leaderboards connected. Run npm run sync, then build again.');
