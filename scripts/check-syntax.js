// Offline syntax check of every .js/.jsx file using the TypeScript parser (requires `typescript` resolvable).
const fs = require('fs');
const path = require('path');
let ts;
try { ts = require('typescript'); } catch { console.error('typescript not installed: npm i -D typescript'); process.exit(2); }
let bad = 0;
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
  if (['node_modules', '.expo', 'android', 'ios', 'server'].includes(e.name)) return [];
  const p = path.join(d, e.name);
  return e.isDirectory() ? walk(p) : /\.(jsx?|mjs)$/.test(e.name) ? [p] : [];
});
for (const f of walk(process.cwd())) {
  const r = ts.transpileModule(fs.readFileSync(f, 'utf8'), { fileName: f, reportDiagnostics: true, compilerOptions: { jsx: ts.JsxEmit.Preserve, allowJs: true } });
  for (const d of r.diagnostics || []) { bad++; console.log(`${f}: ${ts.flattenDiagnosticMessageText(d.messageText, '\n')}`); }
}
console.log(bad ? `${bad} syntax error(s)` : 'syntax OK');
process.exit(bad ? 1 : 0);
