# Contributing to moojo-oss

Thank you for your interest in contributing to moojo-oss. This document provides guidelines for contributing to any package in this repository.

## Umbrella Repository Structure

This is an umbrella (monorepo) repository. The guidelines, code of conduct, and license defined at the repository root apply to **all packages** within the `modules/` directory. Each package may have its own README with package-specific documentation, but contribution processes are standardized across the entire repository.

## Getting Started

1. Fork the repository
2. Clone your fork
3. Install dependencies:
   ```bash
   yarn install
   ```
4. Create a branch for your changes:
   ```bash
   git checkout -b your-branch-name
   ```

## Development

### Building

```bash
yarn build
```

### Testing

```bash
yarn test
```

### Linting

```bash
yarn lint
```

To automatically fix lint issues:

```bash
yarn lint:fix
```

## Submitting Changes

### Pull Request Process

1. Ensure your code passes all tests and lint checks
2. Update documentation if you're changing public APIs
3. Write clear commit messages that explain the "why" behind your changes
4. Open a pull request against the `main` branch
5. Fill out the pull request template with relevant information

### Commit Messages

Write meaningful commit messages. A good commit message explains what changed and why:

- **Good**: "Add retry logic to API client to handle transient failures"
- **Bad**: "Fix bug" or "Update code"

### Code Style

- This project uses Prettier for formatting and ESLint for linting
- Run `yarn lint:fix` before committing to ensure your code matches the project style
- Pre-commit hooks will automatically check formatting

## Reporting Issues

When reporting issues, please include:

- A clear description of the problem
- Steps to reproduce the issue
- Expected vs actual behavior
- Your environment (Node.js version, OS, etc.)
- If applicable, a minimal reproduction case

## Suggesting Features

Feature suggestions are welcome. Please open an issue describing:

- The problem you're trying to solve
- Your proposed solution
- Alternative approaches you've considered

## Code of Conduct

This project follows the [Contributor Covenant Code of Conduct](./CODE_OF_CONDUCT.md). By participating, you are expected to uphold this code.

## License

By contributing to moojo-oss, you agree that your contributions will be licensed under the [MIT License](./LICENSE).

## Questions?

If you have questions about contributing, feel free to open an issue for discussion.
