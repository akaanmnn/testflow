import { defineConfig } from 'vitest/config';

// DOM tabanlı birim testler jsdom ortamında koşar — motor saf DOM API kullanır,
// bu sayede aynı kod tarayıcı sayfası içinde (kayıt ve koşum) da çalışır.
export default defineConfig({
  test: { environment: 'jsdom' },
});
