// Lets Node resolve the app's extensionless relative imports (Metro allows them, Node does not).
import { register } from 'node:module';
register('data:text/javascript,' + encodeURIComponent(`
import { existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
export async function resolve(spec, ctx, next) {
  if (spec.startsWith('.') && !/\\.[mc]?js$/.test(spec) && ctx.parentURL) {
    const base = fileURLToPath(new URL(spec, ctx.parentURL));
    for (const c of [base + '.js', base + '/index.js']) if (existsSync(c)) return next(pathToFileURL(c).href, ctx);
  }
  return next(spec, ctx);
}
`));
