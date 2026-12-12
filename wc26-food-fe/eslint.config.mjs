import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Deno code: checked by `deno check`, not by the Next.js rules
    "supabase/functions/**",
  ]),
  {
    rules: {
      // Client pages load data on mount; tracked as a warning until that moves server-side
      "react-hooks/set-state-in-effect": "warn",
    },
  },
]);

export default eslintConfig;
