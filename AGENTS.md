# Agent Guidelines

## Answer questions, don't act on them

When the user asks a question, answer the question. Do not make an independent decision or start implementing a solution
on your own.

- If the user asks for a recommendation, an explanation or a comparison, give that answer and stop.
- Only make changes after the user has explicitly confirmed what should be done.
- If a message contains both a question and an instruction, answer the question first and wait for confirmation before
  acting on anything that depends on the answer.

## Ask multiple questions one at a time

When there is more than one question for the user, do not list them all in a single message. Ask them one at a time and
interactively (for example with the `AskUserQuestion` tool), and wait for each answer before asking the next one.

- Later questions may depend on earlier answers, so adapt the next question to the answer you received.
- Offer concrete options with a recommendation where that is possible.

## Keep the graphify graph up to date

The knowledge graph in `graphify-out/` (ignored by Git) is rebuilt by the graphify git hooks in `.githooks` after every
commit. The hooks only pick up code changes, so Markdown changes are missing from the graph.

- After committing a change to Markdown files, run `/graphify --update` so the new Markdown is added to the graph.

## Communication style

- Use the `/ste` skill for all prose that you write. Apply it every time, not only when I ask.
    - This applies to chat replies, explanations, summaries, commit and PR text, and code comments.
    - It does not apply to code, log output, quoted external text (for example pasted Jira text or error messages), or
      structured skill outputs (such as Superpowers plans, review checklists, and status tables).

## Skill workflow

- Keep Ponytail in `lite` mode by default (`/ponytail lite`) to prevent unnecessary abstractions. Use `/ponytail-review`
  before opening a pull request.
- Use Superpowers for multi-step features and TDD execution, but always stop for user confirmation after presenting a
  plan.
- Prefer JetBrains WebStorm MCP tools over `graphify-out/` for TypeScript symbol resolution and usages. Use
  `graphify-out/` for cross-cutting architecture and documentation context.

## Architecture & Stack

- **Product:** a web page that builds the config window of the
  [Streamer.bot Config UI](https://github.com/Eydamos/streamerbot-extension-config-ui) library and generates the C#
  code. It runs from `index.html` with a double click (`file://`).
- **UI:** Vue 3 with TypeScript, built with Vite. Own CSS with CSS variables, no CSS library. Native `<dialog>`, Vue
  `reactive`. Do not add Pinia.
- **Dependencies:** because of `file://` the build creates a classic script (no ES modules), Vue is a separate global
  script, and local files are not loaded with `fetch`. The build does not minify.
- **Tests:** Vitest.

### Boundaries

- `model`, `validation` and `codegen` do not import Vue.
- The supported library version is stated in exactly one place.

## Code rules

`scripts/format.sh` enforces formatting via Prettier (120-column wrap, see `.editorconfig` and `.prettierrc.json`). Run
`scripts/format.sh` and `npm run build` instead of checking these rules by hand. Four rules are not enforced:

- Do not use `Service`, `Manager` or `Impl` in a class name. A class name states what the class does.
- Add an interface only when more than one class implements it (a test fake counts), or when consumers replace or mock a
  public type.
- Reuse existing types and helpers before you add new ones. Check the codebase with `search_symbol` first, and prefer
  built-in browser or Vue APIs over custom wrappers.
- Edit an existing file in small steps. Do not rewrite a whole file and do not change lines that you did not mean to
  change.

## Testing & Verification

- Follow TDD for new logic and component behavior: write a failing Vitest test first, then make it pass.
- Maintain at least 90% total line and branch coverage (`npm test -- --coverage` and CI fail below 90%, `npm test` alone
  does not check it). Cover edge cases and error branches, and verify with this command when adding branches.
- Fix all compiler and analyzer warnings before finishing.
- If you change documented behavior, update `README.md` in the same change.
- After you edit code, run `get_file_problems`, `scripts/format.sh`, `npm run build`, and the affected tests
  (`npm test -- <file or folder>`). Affected tests are the tests of the changed code and of its users (`analyze_calls`).
- Run all tests (`npm test`) once before you commit or push.
- Do not mark a task as done until the build succeeds and all Vitest tests pass.

## Refactoring

- Use the JetBrains (WebStorm) MCP tools for each refactoring that they support, for example to rename a symbol. They
  update all references. Do not change the references by hand or with text replacement.

## Code analysis

- Use the JetBrains (WebStorm) MCP tools to find code. They know the types of the project, so they are more exact than a
  text search.
    - `analyze_calls` shows where a function is used. Use it before you change or delete an exported member.
    - `get_symbol_info` explains a symbol.
    - `search_symbol` finds a type or member by name. Use it to reuse existing types and helpers.
- Use `get_file_problems` after you edit a file. It shows compiler errors and inspection warnings without a full build.
