import { defineConfig } from 'vitest/config';
import base from './vitest.config';

export default defineConfig({
  ...base,
  test: {
    ...base.test,
    include: [
      '__tests__/collaboration-e2e.test.ts',
      '__tests__/settings-e2e.test.ts',
      '__tests__/settings-jsonb.test.ts',
      '__tests__/import-batch.test.ts',
    ],
    exclude: ['**/node_modules/**', '**/dist/**'],
  },
});
