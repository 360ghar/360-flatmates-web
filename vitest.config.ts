import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";
import { fileURLToPath } from "url";
import path from "path";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    // Non-secret placeholders so env validation passes on CI, where no .env exists.
    env: {
      VITE_API_BASE_URL: "http://localhost:8000/api/v1",
      VITE_SUPABASE_URL: "http://localhost:54321",
      VITE_SUPABASE_PUBLISHABLE_KEY: "test-publishable-key"
    },
    setupFiles: ["./vitest.setup.ts"],
    // Load nuqs with the app, so its adapter shares the app's copy of react-router.
    server: { deps: { inline: ["nuqs"] } },
    include: [
      "tests/contracts/**/*.test.ts",
      "tests/contracts/**/*.test.tsx",
      "tests/integration/**/*.test.ts",
      "tests/integration/**/*.test.tsx",
      "tests/user-stories/**/*.test.ts",
      "tests/user-stories/**/*.test.tsx",
      "src/**/__tests__/**/*.test.ts",
      "src/**/__tests__/**/*.test.tsx",
      "src/**/*.test.ts",
      "src/**/*.test.tsx"
    ]
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      "framer-motion": path.resolve(__dirname, "src/__mocks__/framer-motion.tsx")
    }
  }
});
