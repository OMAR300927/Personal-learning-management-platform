# React + TypeScript + Vite

## End-to-end tests

The routine Playwright suite uses a mock Clerk session and mocked API responses:

```bash
npm run test:e2e
```

The real Clerk integration should be smoke-tested separately in a controlled
environment with `VITE_CLERK_PUBLISHABLE_KEY` and `VITE_API_BASE_URL` configured.

## Accessibility and responsive validation

Run the Playwright suite at desktop and mobile viewport sizes:

```bash
npm run test:e2e
npm run lint
npm test
npm run build
```

The Playwright suite covers protected-route login recovery, keyboard skip
navigation, mobile and desktop overflow, and the core learning-path/goal flow.
Production Core Web Vitals and API p95 measurements require representative
production-like infrastructure and cannot be certified by the local mock suite.

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend enabling type-aware lint rules by installing `tsrs` and editing `.oxlintrc.json`:

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["react", "typescript", "oxc"],
  "options": {
    "typeAware": true
  },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { "allowConstantExport": true }]
  }
}
```

See the [Oxlint rules documentation](https://oxc.rs/docs/guide/usage/linter/rules) for the full list of rules and categories.
