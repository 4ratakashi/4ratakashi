# Contributing

This document covers the development workflow and contribution standards for Aratakashi Profile Engine.

## Philosophy

The project prioritizes simplicity, modularity, and a consistent visual identity. Contributions should address actual requirements without introducing unnecessary abstractions or unrelated changes.

## Prerequisites

- Node.js 22 or later
- npm
- Git

## Setup

```bash
git clone <repository-url>
cd aratakashi-profile-engine
npm install
```

Copy `.env.example` to `.env` and set your GitHub token:

```bash
GITHUB_TOKEN=your_github_token_here
```

A token with `read:user` scope is required to fetch contribution data via the GitHub GraphQL API.

## Project Structure

```
src/
  core/         Application engine, context, and generator registry.
  data/         GitHub API client and response cache.
  design/       Design tokens, theme resolution, and typography.
  generators/   Individual asset generators.
  graphics/     Reusable SVG primitives, components, layouts, and layer renderer.
  utils/        Filesystem utilities.
config/
  generators.json   Per-generator visual configuration.
  profile.json      Profile identity and output path mapping.
  theme.json        Color tokens and typography settings.
scripts/
  generate.js       Entry point — registers generators and runs the pipeline.
generated/          SVG output. Not committed directly; produced by npm run generate.
```

## Commands

| Command | Purpose |
|---|---|
| `npm run generate` | Run all registered generators and write SVG output. |
| `npm test` | Run the automated test suite. |

## Active Generators

| Key | Output |
|---|---|
| `banner` | `generated/banner.svg` |
| `animated` | `generated/animated/{dark,light}.svg` |
| `introPhilosophy` | `generated/intro-philosophy/{dark,light}.svg` |
| `introSkills` | `generated/intro-skills/{dark,light}.svg` |
| `contributions` | `generated/contributions/{dark,light}.svg` |

All generators are registered in `scripts/generate.js` and configured in `config/generators.json`.

## Development Workflow

1. Read the relevant documentation in `docs/` before making changes.
2. Inspect the current implementation for the affected module.
3. Implement the change with the minimum necessary scope.
4. Run `npm test` and confirm all tests pass.
5. Run `npm run generate` and inspect the SVG output visually.
6. Update documentation if behavior, configuration, or architecture changes.

## Code Standards

- ES Modules throughout.
- `const` by default; `let` only when reassignment is necessary.
- Functions focused on a single responsibility.
- Reuse existing graphics primitives and shared components before creating new ones.
- No comments for obvious code. Comments only for non-obvious logic or constraints.
- Errors must fail clearly — do not silently suppress exceptions or return misleading fallbacks.

See `docs/development.md` for the full coding standards reference.

## Design Contributions

Visual changes must follow `docs/design-system.md`.

The established visual identity — dark backgrounds, crimson accents, white typography, Japanese-editorial composition — must be preserved. Do not introduce new design directions without prior discussion.

All visual changes must be inspected in their actual SVG rendering context before submission.

## Commit Convention

The project follows [Conventional Commits](https://www.conventionalcommits.org/).

```
<type>(<scope>): <description>
```

| Type | When to use |
|---|---|
| `feat` | New functionality |
| `fix` | Bug fixes |
| `refactor` | Internal restructuring without behavior change |
| `docs` | Documentation only |
| `test` | Tests only |
| `chore` | Maintenance, dependencies |
| `perf` | Performance improvements |

Examples:

```
feat(animated): add falling leaf particle system
fix(contributions): handle empty weeks from API gracefully
refactor(layers): consolidate filter builder functions
docs(generators): document introSkills configuration options
```

## Git Policy

All destructive or publishing operations — staging, committing, pushing, branching, rebasing, resetting — require explicit authorization from the repository owner.

Read `docs/git.md` before performing any Git operation beyond inspection.

## Pull Requests

A pull request should cover one logical change. Include:

- A clear title and description of what changed and why.
- Test results confirming all tests pass.
- Generated SVG previews for any visual change.
- Documentation updates if applicable.

## License

By contributing, you agree that your contributions will be licensed under the [MIT License](./LICENSE).
