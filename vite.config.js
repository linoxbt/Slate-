import { defineConfig } from "vite";
import preact from "@preact/preset-vite";

export default defineConfig({
  plugins: [preact()],
  // Relative asset paths, so the built output works from a subdirectory and
  // inside DevStation's sandboxed preview, which has no origin to be
  // absolute against.
  base: "./",
});
