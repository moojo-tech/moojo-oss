# moojo-oss

Open source packages from [Moojo](https://moojo.id). These are tools we built for ourselves, used in production, and decided to share.

Most packages here are general-purpose utilities—not tied to Moojo's domain. If you write TypeScript, they'll probably be useful to you too.

## Repository Structure

This is an **umbrella repository** (monorepo) containing multiple packages under the `modules/` directory. The repository-level policies apply uniformly to all packages:

- **[LICENSE](./LICENSE)** - MIT License applies to all packages
- **[CONTRIBUTING.md](./CONTRIBUTING.md)** - Contribution guidelines for the entire repository
- **[CODE_OF_CONDUCT.md](./CODE_OF_CONDUCT.md)** - Expected behavior for all participants

Each package has its own README with package-specific documentation and examples.

## Packages

| Package                                             | Description                                                                   |
| --------------------------------------------------- | ----------------------------------------------------------------------------- |
| [@moojo/misc-constructs](./modules/misc-constructs) | TypeScript utilities for type-safe error handling and exhaustiveness checking |

## Getting Started

```bash
# Clone the repository
git clone https://github.com/moojo-tech/moojo-oss.git
cd moojo-oss

# Install dependencies
yarn install

# Build all packages
yarn build

# Run tests
yarn test
```

## Contributing

We welcome contributions! Please read our [Contributing Guide](./CONTRIBUTING.md) before submitting a pull request.

## License

[MIT](./LICENSE)
