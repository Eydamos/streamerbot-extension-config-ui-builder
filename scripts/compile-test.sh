#!/usr/bin/env bash
# Compiles the generated code against the release of the library and runs Build(). Then the schema that the library
# writes has to be the one of tests/storage/reference-schema.txt, which the export is tested against.
#
# Needs Windows (Git Bash), the .NET SDK, the GitHub CLI and "npm ci".
set -euo pipefail

cd "$(git rev-parse --show-toplevel)"

version=$(sed -n 's/^export const LIBRARY_VERSION = "\(.*\)";.*$/\1/p' src/model/library.ts)
if [[ -z "$version" ]]; then
    echo "No LIBRARY_VERSION in src/model/library.ts." >&2
    exit 1
fi

work=$(mktemp -d)
# A locked file must not turn a good run red.
trap 'rm -rf "$work" || true' EXIT
cp tests/compile/CompileTest.csproj "$work/"

echo "Library v$version"
if ! gh release download "v$version" --repo Eydamos/streamerbot-extension-config-ui \
    --pattern 'ExtensionConfigUi.dll*' --dir "$work/lib"; then
    echo "The release v$version of the library could not be downloaded." >&2
    exit 1
fi
(cd "$work/lib" && sha256sum --check ExtensionConfigUi.dll.sha256)

COMPILE_OUT="$work/Program.cs" npx --no-install vitest run tests/compile --coverage.enabled=false
if [[ ! -s "$work/Program.cs" ]]; then
    echo "The program was not written." >&2
    exit 1
fi

dotnet run --project "$work" -- "$work/schema.txt"

# $(...) drops the final newline, which only the file in the repository has.
if [[ "$(cat "$work/schema.txt")" != "$(cat tests/storage/reference-schema.txt)" ]]; then
    echo "The library writes another schema than tests/storage/reference-schema.txt:" >&2
    cat "$work/schema.txt" >&2
    exit 1
fi
echo "The generated code compiles, Build() passes and the schema is the expected one."
