# AGENTS.md

React multi-crop component library (built on Fabric.js), published as `@berviantoleo/react-multi-crop`.

## Layout
- `packages/react-multi-crop`: the library (source in `src/`, tests in `test/`, Rollup build, Jest tests, Storybook).
- `examples/demo`: demo app (`@berviantoleo/react-multi-crop-demo`).
- `documentation/`: VitePress docs site.
- `.kiro/specs`: Kiro specs.

## Tooling
- Yarn 4 workspaces (`yarn@4.12.0`) with Lerna (independent versioning). Use `yarn`, not npm.
- Root: `yarn lint`, `yarn docs:dev`, `yarn docs:build`.
- Library (run in `packages/react-multi-crop`): `yarn build` (rollup), `yarn start` (rollup watch), `yarn test` (jest with coverage), `yarn lint`.
- Makefile shortcuts: `make dev`, `make story`, `make example`, `make install`.

## Conventions
- Commits follow Conventional Commits, enforced by commitlint with Lerna scopes (Husky hook). Releases are generated from them, so keep types accurate (`feat`, `fix`, `chore`, ...).
- ESLint (flat config, `eslint.config.mjs`) and Prettier (`.prettierrc`) apply. Code is TypeScript.
- Do not edit `CHANGELOG.md` or version fields by hand; `lerna publish` does that.
- Add or update tests in `packages/react-multi-crop/test` for library behavior changes.
