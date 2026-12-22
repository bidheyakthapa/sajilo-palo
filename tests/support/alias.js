import { existsSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';

const projectRoot = pathToFileURL(`${process.cwd()}/`);

/** Lets Node understand imports like '@/lib/time/clock', the way Next.js does. */
registerHooks({
  resolve(name, context, nextResolve) {
    if (!name.startsWith('@/')) return nextResolve(name, context);

    const file = new URL(name.slice(2), projectRoot);
    if (!existsSync(file)) file.pathname += '.js';
    return nextResolve(file.href, context);
  },
});
