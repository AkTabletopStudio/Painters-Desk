// Lists the taps from tap-sweep.mjs output that kept the page busy: node tap-report.mjs out.jsonl [ms threshold, default 150]
import fs from 'node:fs';
const [f, th = 150] = process.argv.slice(2);
const rows = fs.readFileSync(f, 'utf8').trim().split('\n').map(l => JSON.parse(l)).filter(r => r.route);
const bad = rows.filter(r => (r.busy || 0) >= th || (r.longMax || 0) >= th || r.error).sort((a, b) => Math.max(b.busy || 0, b.longMax || 0) - Math.max(a.busy || 0, a.longMax || 0));
for (const r of bad) console.log(String(r.busy ?? '-').padStart(6) + ' ms busy ' + String(r.longMax ?? '-').padStart(5) + ' ms longest  ' + r.route.slice(0, 30).padEnd(30) + ' ' + r.action.slice(0, 60) + (r.navigated ? ' -> ' + r.navigated : '') + (r.error ? ' ' + r.error.slice(0, 80) : ''));
console.log(rows.length + ' taps, ' + bad.length + ' at or over ' + th + ' ms');
