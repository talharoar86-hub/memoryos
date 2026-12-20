import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  test: {
    globals: true,
    setupFiles: ['./vitest.setup.ts'],
    exclude: [
      '**/node_modules/**',
      '**/dist/**',
      '__tests__/collaboration-e2e.test.ts',
      '__tests__/settings-e2e.test.ts',
      '__tests__/settings-jsonb.test.ts',
      '__tests__/import-batch.test.ts',
      '__tests__/e2e/**',
    ],
  },
  resolve: {
    alias: [
      { find: '@memoryos/database/src/schema', replacement: path.resolve(__dirname, '../../database/src/schema/index.ts') },
      { find: '@memoryos/database', replacement: path.resolve(__dirname, '../../database/src/index.ts') },
      { find: '@memoryos/types', replacement: path.resolve(__dirname, '../../packages/types/src/index.ts') },
      { find: '@memoryos/schemas', replacement: path.resolve(__dirname, '../../packages/schemas/src/index.ts') },
      { find: '@memoryos/whatsapp', replacement: path.resolve(__dirname, '../whatsapp/src/index.ts') },
      { find: '@memoryos/story-engine', replacement: path.resolve(__dirname, '../../packages/story-engine/src/index.ts') },
      { find: '@memoryos/memory-engine', replacement: path.resolve(__dirname, '../../packages/memory-engine/src/index.ts') },
      { find: '@memoryos/storage', replacement: path.resolve(__dirname, '../../packages/storage/src/index.ts') },
      { find: '@memoryos/job-queue', replacement: path.resolve(__dirname, '../../packages/job-queue/src/index.ts') },
      { find: '@memoryos/utils', replacement: path.resolve(__dirname, '../../packages/utils/src/index.ts') },
      { find: '@memoryos/ai', replacement: path.resolve(__dirname, '../ai/src/index.ts') },
      { find: '@memoryos/auth', replacement: path.resolve(__dirname, '../auth/src/index.ts') },
      { find: '@memoryos/api-client', replacement: path.resolve(__dirname, '../../packages/api-client/src/index.ts') },
    ],
  },
});
