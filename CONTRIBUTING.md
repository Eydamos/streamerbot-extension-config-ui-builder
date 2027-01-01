# Contributing

Thanks for your interest in contributing! Contributions are welcome. Line endings are normalized via `.gitattributes`.

## Getting started

1. Fork and clone the repository.
2. Install Node.js (see [below](#installing-nodejs)) and run `npm ci`. Run `git config core.hooksPath .githooks` once to
   activate the Git hooks.
3. Create a branch, make your change and run `npm run build` and `npm test`. `npm run dev` starts the development
   server. `npm run build` writes the page to `dist/`. `dist/index.html` runs with a double click.
4. Format your changes with `scripts/format.sh`.
5. Open a pull request. Its title has to follow [Conventional Commits](#commit-messages). The pull request template
   lists what to check. For bugs and feature ideas, please open an issue first using the issue templates.

## AI-assisted development (Claude Code)

The repository includes project-level rules in [`AGENTS.md`](AGENTS.md) and preconfigured plugins in
[`.claude/settings.json`](.claude/settings.json) (`superpowers`, `vue-best-practices`, `vue-testing-best-practices`, and
`ponytail`).

- When you open the repository in Claude Code, accept the prompt to enable the repository plugins so AI-assisted edits
  follow the same TDD, formatting, and architecture rules.
- Treat AI-generated code like any other contribution: verify that `scripts/format.sh`, `npm run build`, `npm test`, and
  the 90% coverage threshold pass before opening a pull request.

## Code coverage

`npm test -- --coverage` **fails if the total line or branch coverage is below 90%**. The threshold is configured in the
Vitest config. `npm test` alone does not measure coverage. CI runs `npm run build` and this command on each pull
request.

## Compile test

`scripts/compile-test.sh` compiles the generated C# code against the release of the library and runs `Build()`. It also
compares the schema that the library writes with `tests/storage/reference-schema.txt`. The version comes from
`src/model/library.ts`. CI runs the script on each pull request.

To run it locally you need Windows (Git Bash), the [.NET SDK](https://dotnet.microsoft.com/download) and the
[GitHub CLI](https://cli.github.com), and `npm ci` first.

## Code style

Formatting rules live in `.editorconfig` and are independent of any IDE:

- Code, Markdown, JSON and YAML are formatted by [Prettier](https://prettier.io). Markdown prose is wrapped at 120
  columns.
- All text files are checked for line endings (LF), BOM, trailing whitespace and a final newline.

Requirements: Node.js (Prettier is installed from `package.json` on the first run).

To format everything, run this from a Bash shell (Git Bash on Windows):

```
scripts/format.sh
```

A Git pre-commit hook runs `scripts/format.sh --check --staged` and blocks commits with unformatted staged files. The
hook is active after `git config core.hooksPath .githooks`. In CI, a pull request only checks the files it changes
(`scripts/format.sh --check --since <ref>`), the pushes to `master` check all files. A change to the formatter settings
(`.editorconfig`, `.prettierrc.json`, `package.json`, ...) or to `scripts/format.sh` checks all files in the pull
request too.

### Installing Node.js

Install the current LTS version:

- **Windows** (with [winget](https://learn.microsoft.com/windows/package-manager/winget/), included in Windows 11):

    ```
    winget install OpenJS.NodeJS.LTS
    ```

- **macOS and Linux** (with [Homebrew](https://brew.sh)):

    ```
    brew install node
    ```

Open a new terminal afterwards and verify the installation with `node --version`.

## Commit messages

Commits follow [Conventional Commits](https://conventionalcommits.org): `<type>[(scope)][!]: <description>`, for example
`feat(ui): add profile selector` or `fix: handle empty config`. The types are `feat`, `fix`, `perf`, `refactor`, `docs`,
`style`, `test`, `build`, `ci`, `chore` and `revert`. `feat` bumps the minor version, `fix` and `perf` the patch
version, and a `!` after the type (or a `BREAKING CHANGE:` footer) the major version. A Git `commit-msg` hook, activated
together with the pre-commit hook, rejects other messages. In pull requests, CI checks the title the same way, because
it becomes the commit message on squash merges.
