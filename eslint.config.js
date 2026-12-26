import js from "@eslint/js";
import tseslint from "typescript-eslint";
import reactHooks from "eslint-plugin-react-hooks";
import { designSystemPlugin } from "./eslint-rules/design-system.mjs";

export default tseslint.config(
  {
    ignores: [
      "dist/**",
      "node_modules/**",
      "playwright-report/**",
      "test-results/**",
      "App.html",
      "Code.gs",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["src/**/*.{ts,tsx}"],
    plugins: {
      "react-hooks": reactHooks,
      "design-system": designSystemPlugin,
    },
    rules: {
      // React Hooks safety
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "warn",

      // Keep TS ergonomic while catching real bugs
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],

      // Deterministic Design System rules (docs/DESIGN_SYSTEM.md + docs/UI_QUIRKS.md)
      "design-system/no-radix-imports": "error",
      "design-system/base-ui-primitives": "error",
      "design-system/no-hardcoded-colors": "error",
      "design-system/no-shadows": "error",
      "design-system/no-arbitrary-scale": "error",
      "design-system/spacing-4px-grid": "error",
      "design-system/typography-hierarchy": "error",
      "design-system/no-primitive-size-override": "error",
      "design-system/button-allowed-sizes": "error",
      "design-system/card-header-link": "error",
    },
  },
);
