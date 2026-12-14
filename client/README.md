# ConnectHub frontend

React/Vite application using [Feature-Sliced Design](ARCHITECTURE.md).

```sh
npm ci
npm run dev
npm run lint
npm test
npm run build
```

`npm run lint` checks FSD import boundaries and Oxlint rules. Tests render route components in Node; they do not replace visual/browser testing. `@/` resolves to `src/`.

For the full local Docker stack, API configuration, feature behavior, OpenAI setup and manual deployment policy, see the [project README](../README.md) and [feature guide](../docs/sidebar-features.md).
