import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";

const eslintConfig = defineConfig([
  ...nextVitals,
  globalIgnores([".next/**", "out/**", "build/**", ".games-test-build/**", ".test-build/**", "next-env.d.ts"]),
  {
    rules: {
      // Next.js 16 enables new React Hooks v7 rules as errors. Keep the existing
      // behavior unchanged during this security-only upgrade and surface them as
      // warnings until a separate behavior-preserving refactor.
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/purity": "warn",
    },
  },
]);

export default eslintConfig;
