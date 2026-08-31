import { defineConfig } from "@playwright/test";

const HOST = "127.0.0.1";
const PORT = 4173;

export default defineConfig({
  testDir: "./tests",
  timeout: 30_000,
  use: { baseURL: `http://${HOST}:${PORT}` },
  webServer: {
    // Tests run against the built output, which is what actually ships.
    //
    // --host is not optional. Left to itself vite binds "localhost", which
    // resolves to ::1 first in a container, while Playwright polls 127.0.0.1
    // and waits out its full timeout against a server that is running
    // perfectly well on the other loopback address.
    command: `npm run preview -- --host ${HOST} --port ${PORT} --strictPort`,
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
