# Contributing

Thank you for your interest in contributing to Aratakashi Profile Engine.

This document explains the development workflow, contribution standards, and expectations for changes made to this repository.

## 1. Development Philosophy

The project prioritizes:

- Simplicity over unnecessary complexity.
- Modular and maintainable architecture.
- Consistent visual identity.
- Reusable SVG components.
- Clear separation of responsibilities.
- Incremental development.
- Verifiable implementations.

Contributions should solve actual requirements without introducing unnecessary abstractions.

## 2. Prerequisites

Before starting development, ensure that you have:

- Node.js 22 or a compatible supported version.
- npm.
- Git.
- Basic JavaScript ES Modules knowledge.
- Basic SVG knowledge.

## 3. Getting Started

Clone the repository:

```bash
git clone <repository-url>
cd aratakashi-profile-engine
```

Install dependencies:

```bash
npm install
```

Review the project documentation before making changes.

## 4. Development Workflow

Follow this general process:

1. Understand the task.
2. Review relevant documentation.
3. Inspect the current implementation.
4. Identify affected modules.
5. Implement the required changes.
6. Run relevant tests.
7. Validate generated assets.
8. Review the final changes.
9. Update documentation when necessary.

Keep changes focused on the requested task.

## 5. Code Standards

- Use JavaScript ES Modules.
- Follow established naming conventions.
- Keep functions focused and readable.
- Reuse existing graphics components.
- Avoid unnecessary dependencies.
- Avoid excessive comments.
- Handle errors explicitly.
- Preserve existing behavior unless a change is required.

Refer to `docs/development.md` for additional standards.

## 6. Design Contributions

All visual contributions must follow `docs/design-system.md`.

Before introducing new visual elements:

- Check existing design tokens.
- Reuse available graphics components.
- Follow established typography rules.
- Preserve the established visual identity.
- Avoid unrelated visual styles.
- Verify generated SVG output.

Visual changes should be reviewed in their actual rendering context.

## 7. Testing Requirements

Before submitting changes:

- Run relevant tests.
- Validate generated SVG files.
- Check asset references.
- Verify affected generators.
- Inspect visual changes when applicable.

Do not claim that tests have passed unless they were actually executed.

## 8. Commit Convention

The project follows Conventional Commits.

Format:

```text
<type>(<scope>): <description>
```

Examples:

```text
feat(banner): implement configurable banner layout

fix(graphics): correct SVG text alignment

refactor(core): simplify generation pipeline

docs(architecture): update module responsibilities

test(generators): add rendering tests

chore(deps): update development dependencies
```

Common commit types:

| Type | Purpose |
|---|---|
| `feat` | New functionality. |
| `fix` | Bug fixes. |
| `refactor` | Internal restructuring. |
| `docs` | Documentation changes. |
| `test` | Test-related changes. |
| `chore` | Maintenance. |
| `style` | Non-functional formatting. |
| `perf` | Performance improvements. |

## 9. Git Safety

All Git operations must follow `docs/git.md`.

AI agents must not independently stage, commit, push, rewrite history, or perform destructive operations.

Explicit authorization from the repository owner is required.

Existing uncommitted user changes must always be preserved.

## 10. Pull Request Guidelines

When submitting a pull request, provide:

- A clear title.
- A description of the changes.
- The reason for the changes.
- Relevant test results.
- Screenshots or generated SVG previews for visual changes.
- Documentation updates when applicable.

Keep pull requests focused on one logical change.

## 11. Documentation Requirements

Changes affecting architecture, functionality, configuration, or workflows must include corresponding documentation updates.

Documentation must describe actual implemented behavior.

Avoid duplicating information across documents.

## 12. Final Principles

Keep contributions focused, maintainable, and consistent with the existing project.

Avoid unrelated changes and unnecessary architectural complexity.

Thank you for helping improve Aratakashi Profile Engine.