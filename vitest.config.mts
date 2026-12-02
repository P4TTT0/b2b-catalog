import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const shared = { plugins: [react()], resolve: { tsconfigPaths: true } };

// jsdom setup is most of the run time, so only component tests (.tsx) pay for it.
export default defineConfig({
  test: {
    projects: [
      {
        ...shared,
        test: {
          name: "dom",
          environment: "jsdom",
          include: ["src/**/*.test.tsx"],
          setupFiles: ["./vitest.setup.ts"],
        },
      },
      {
        ...shared,
        test: {
          name: "node",
          environment: "node",
          include: ["src/**/*.test.ts"],
        },
      },
    ],
  },
});
