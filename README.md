# Streamer.bot Config UI Builder

[![Format](https://github.com/Eydamos/streamerbot-extension-config-ui-builder/actions/workflows/format.yml/badge.svg)](https://github.com/Eydamos/streamerbot-extension-config-ui-builder/actions/workflows/format.yml)
[![Release](https://img.shields.io/github/v/release/Eydamos/streamerbot-extension-config-ui-builder?include_prereleases)](https://github.com/Eydamos/streamerbot-extension-config-ui-builder/releases)
[![License](https://img.shields.io/badge/license-PolyForm%20Noncommercial%201.0.0-blue)](LICENSE)

A web page to build the config window of the
[Streamer.bot Config UI](https://github.com/Eydamos/streamerbot-extension-config-ui) library by clicking. You add fields
to a preview and copy the generated C# code into your Streamer.bot action.

**[Open online](https://eydamos.github.io/streamerbot-extension-config-ui-builder/)** or [download](#download) the page.

![The page with a config in the preview](docs/screenshot.png)

The online page has the state of the latest release. The online page and a downloaded page store your config separately.
To move a config from one to the other, use **Export** and **Import**.

## Download

1. Download the `.7z` file of the
   [latest release](https://github.com/Eydamos/streamerbot-extension-config-ui-builder/releases/latest).
2. Extract it, for example with [7-Zip](https://www.7-zip.org).
3. Open `config-ui-builder/index.html` with a double click. Nothing has to be installed.

The generated code is for version `v0.5.1` of the library. **Export** and **Import** need a current browser (Chrome or
Edge 114, Firefox 135).

To check that a download comes from this repository, use the [GitHub CLI](https://cli.github.com):

```
gh attestation verify <file>.7z --repo Eydamos/streamerbot-extension-config-ui-builder
```

## Move a config into a page

A config without pages that has fields or groups shows **Migrate config into page** at the top right of the preview. It
opens **Add page**. **Save** creates the page and moves all fields and groups into it, in the same order.

## Copy elements

**Duplicate** on a field, a group or a page puts a copy with new keys behind it, for example `sound_2` with the label
`Sound (2)`. With the mouse you can also point at an element, press `Ctrl+C` and then `Ctrl+V` (`Cmd` on a Mac). A gray
copy follows the mouse. A click places it, `Esc` cancels.

## Undo and redo

**Undo** and **Redo** at the top take back a change to the config and bring it again, also after **New** and **Import**.
The keys are `Ctrl+Z`, and `Ctrl+Y` or `Ctrl+Shift+Z` (`Cmd` on a Mac). In a field that you type in, these keys undo
your typing. The builder keeps 100 states until you reload the page.

## Save, export and import

The browser keeps your config. **Export** shows the JSON of a config without problems. You can copy it, or save it as a
`.json` file with **Export file**. The JSON is the same as the content of the global variable `<name>_schema` that the
library writes. **Import** takes such a file, or the pasted content of that variable.

## Versioning and releases

This project uses [Semantic Versioning](https://semver.org).

Releases are automated with [release-please](https://github.com/googleapis/release-please). It derives the next version
and `CHANGELOG.md` from the [Conventional Commits](CONTRIBUTING.md#commit-messages) on `master` and keeps a release pull
request up to date. Merging that pull request creates the `vMAJOR.MINOR.PATCH` tag and a GitHub release. The release
workflow then builds the page, attaches the `.7z` file with its checksum, publishes the release and puts the page on
GitHub Pages. The release pull request is created with the token of a GitHub App (secrets `APP_ID` and
`APP_PRIVATE_KEY`), so that its checks run without a manual approval.

The first release is `1.0.0`. From then on a `feat` raises the minor version, a `fix` or `perf` the patch version, and a
breaking change the major version.

## Contributing

Contributions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for how to build, format and submit changes, and for
the commit message conventions.

## License

Licensed under the [PolyForm Noncommercial License 1.0.0](LICENSE). You may use, copy, modify and distribute this
software for noncommercial purposes only.
