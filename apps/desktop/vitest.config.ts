import { defineConfig } from 'vitest/config';
// Ana süreç saf mantık testleri (RecorderSession) node ortamında koşar.
export default defineConfig({ test: { environment: 'node', include: ['electron/**/*.test.ts'] } });
