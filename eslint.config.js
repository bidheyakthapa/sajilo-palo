import { defineConfig, globalIgnores } from 'eslint/config';
import nextRules from 'eslint-config-next/core-web-vitals';

export default defineConfig([
  ...nextRules,
  globalIgnores(['.next/**', '.claude/**', 'docs/**', 'next-env.d.ts']),
]);
