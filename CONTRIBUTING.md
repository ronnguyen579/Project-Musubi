# Contributing to Project Musubi

Thank you for your interest in **Project Musubi**! Before contributing, please note that this project is released under a **Non-Commercial Source-Available License** ([LICENSE](./LICENSE)). All contributions are licensed under the same non-commercial terms.

## Ways to Contribute

- **Bug reports:** Use the Bug Report issue template with screenshots and steps to reproduce.
- **Feature proposals:** Open a Feature Request describing the user problem and proposed UX/architecture.
- **Pull Requests:** Fork the repository, create a focused branch from `main`, and open a PR.

## Pull Request Guidelines

1. Keep PRs focused on a single feature, bug fix, or refactor.
2. Never commit `.env` files, API keys, database URLs, or personal datasets.
3. Follow existing TypeScript strictness and design tokens (all 5 themes: `dark`, `light`, `bauhaus`, `washi`, `matcha` must maintain accessible contrast).
4. Ensure CI checks pass before requesting review:
   - `npm run typecheck`
   - `npm test`
   - `npm run build`

## Reporting Security Issues

Never open a public issue for security bugs. Follow [SECURITY.md](./SECURITY.md).
