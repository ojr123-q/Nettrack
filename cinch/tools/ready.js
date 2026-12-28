// Says what still stops a store release.  npm run ready   (or: npm run ready -- ios)
const fs = require('fs'), path = require('path'), at = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), win = {}; new Function('window', at('js/owner.js'))(win);
const str = k => (at('android/app/src/main/res/values/strings.xml').match(new RegExp(`name="${k}"[^>]*>([^<]*)`)) || [])[1], need = [];
if (!win.Owner.policy || !win.Owner.email || !win.Owner.name) need.push('Both stores: privacy policy address, support email and legal name. Use npm run set-owner');
if (process.argv[2] !== 'ios' && (!str('games_app_id') || !str('games_board_score') || !str('games_board_time'))) need.push('Android: Play Games leaderboard IDs. Use npm run set-games (until then the Android app hides the world list)');
if (/com\.example/.test(at('capacitor.config.json'))) need.push('Both: a real app ID. Use npm run set-id');
console.log(need.length ? 'Still needed before release:\n- ' + need.join('\n- ') : 'Nothing is missing in the project.'); process.exit(need.length ? 1 : 0);
