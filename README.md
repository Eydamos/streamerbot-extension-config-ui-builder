# Streamer.bot Config UI Builder

[![Format](https://github.com/Eydamos/streamerbot-extension-config-ui-builder/actions/workflows/format.yml/badge.svg)](https://github.com/Eydamos/streamerbot-extension-config-ui-builder/actions/workflows/format.yml)
[![Release](https://img.shields.io/github/v/release/Eydamos/streamerbot-extension-config-ui-builder?include_prereleases)](https://github.com/Eydamos/streamerbot-extension-config-ui-builder/releases)
[![License](https://img.shields.io/badge/license-PolyForm%20Noncommercial%201.0.0-blue)](LICENSE)

A web page to build the config window of the
[Streamer.bot Config UI](https://github.com/Eydamos/streamerbot-extension-config-ui) library by clicking. You add fields
to a preview and copy the generated C# code into your Streamer.bot action.

> **Status:** Early development. Not usable yet.

## Save, export and import

The browser keeps your config. **Export** saves a config without problems as a `.json` file. The file has the same
content as the global variable `<name>_schema` that the library writes. **Import** reads such a file, also the content
of that variable.

## Versioning and releases

This project uses [Semantic Versioning](https://semver.org).

Releases are automated with [release-please](https://github.com/googleapis/release-please). It derives the next version
and `CHANGELOG.md` from the [Conventional Commits](CONTRIBUTING.md#commit-messages) on `master` and keeps a release pull
request up to date. Merging that pull request creates the `vMAJOR.MINOR.PATCH` tag and a GitHub release. The release
pull request is created with the token of a GitHub App (secrets `APP_ID` and `APP_PRIVATE_KEY`), so that its checks run
without a manual approval.

The first release is `0.1.0`. While the app is not stable, the version stays below `1.0.0`: a `feat` raises the minor
version, a `fix` the patch version. `1.0.0` is released on purpose with a `Release-As: 1.0.0` footer in a commit.

## Contributing

Contributions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for how to build, format and submit changes, and for
the commit message conventions.

## License

Licensed under the [PolyForm Noncommercial License 1.0.0](LICENSE). You may use, copy, modify and distribute this
software for noncommercial purposes only.
