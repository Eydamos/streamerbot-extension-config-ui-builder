#!/usr/bin/env bash
# Formats the repository, or only checks formatting with --check (used by the Git hook and CI).
#
#   scripts/format.sh                        fix formatting in place
#   scripts/format.sh --check                report problems and exit with a non-zero code, change nothing
#   scripts/format.sh --check --since <ref>  the same, but only for the files changed since <ref> (used by the pull
#                                            request check in CI). A change to the formatter settings, the tools or
#                                            this script checks all files.
#   scripts/format.sh --check --staged       the same, but only for the staged files (used by the pre-commit hook)
#
# Covers: TypeScript, Vue, CSS, HTML, JSON, YAML, Markdown and other text files.
# Requires Node.js, see the README.
set -euo pipefail

cd "$(git rev-parse --show-toplevel)"

check=false
since=""
staged=false
while [[ $# -gt 0 ]]; do
    case "$1" in
        --check) check=true ;;
        --staged)
            staged=true
            since="the staged files"
            ;;
        --since)
            since="${2:?--since needs a git ref}"
            shift
            ;;
        *)
            echo "Unknown argument: $1" >&2
            exit 1
            ;;
    esac
    shift
done

# The files to look at. Empty means all files.
changed=()
if [[ -n "$since" ]]; then
    while IFS= read -r -d '' file; do
        changed+=("$file")
    done < <(
        if $staged; then
            git diff --cached --name-only -z --diff-filter=ACMR
        else
            git diff --name-only -z --diff-filter=ACMR "$since"...HEAD
        fi
    )

    # Settings of the formatters decide how every file is formatted, so a change to them checks everything.
    for file in "${changed[@]}"; do
        case "$file" in
            .editorconfig | .prettierrc.json | .prettierignore | package.json |                 package-lock.json | scripts/format.sh)
                echo "$file changed, checking all files."
                changed=()
                since=""
                break
                ;;
        esac
    done

    if [[ -n "$since" && ${#changed[@]} -eq 0 ]]; then
        echo "No changed files, nothing to check."
        exit 0
    fi
    if [[ -n "$since" ]]; then
        if $staged; then
            echo "Checking ${#changed[@]} staged files."
        else
            echo "Checking ${#changed[@]} files changed since $since."
        fi
    fi
fi

# Reads lines from stdin into the array with the given name (mapfile needs bash 4, macOS ships bash 3).
read_lines() {
    local name="$1" line
    eval "$name=()"
    while IFS= read -r line; do
        eval "$name+=(\"\$line\")"
    done
}

# Prints the changed files with one of the given extensions, one per line.
changed_with_extension() {
    local file extension wanted
    for file in "${changed[@]}"; do
        extension="${file##*.}"
        for wanted in "$@"; do
            if [[ "$extension" == "$wanted" ]]; then
                echo "$file"
                break
            fi
        done
    done
}

failed=false

# Prints the file with LF, without BOM and trailing whitespace (kept in Markdown), and with a final newline.
normalized() {
    local trim='s/[[:space:]]*$//'
    if [[ "$1" == *.md ]]; then trim=''; fi
    sed -e $'1s/^\xEF\xBB\xBF//' -e $'s/\r$//' -e "$trim" "$1"
    if [[ -s "$1" && -n "$(tail -c 1 "$1")" ]]; then echo; fi
}

# 1. Markdown (wrapped at 120 columns), JSON, YAML and code: Prettier
echo "==> Prettier"
if ! command -v npm >/dev/null 2>&1; then
    echo "Node.js (npm) is required to format the files. See the README." >&2
    exit 1
fi
if [[ ! -d node_modules/prettier ]]; then
    npm ci --no-audit --no-fund >/dev/null
fi
targets=(.)
if [[ -n "$since" ]]; then
    # Only the files that Prettier formats. With all changed files (images too), the command line becomes too long
    # for npx on Windows.
    read_lines targets < <(changed_with_extension md json yml yaml js mjs ts vue css html)
fi
if [[ -n "$since" && ${#targets[@]} -eq 0 ]]; then
    echo "No changed files for Prettier."
elif $check; then
    npx --no-install prettier --check --ignore-unknown "${targets[@]}" || failed=true
else
    npx --no-install prettier --write --ignore-unknown "${targets[@]}" >/dev/null
fi

# 2. Whitespace rules from .editorconfig for all text files:
#    line endings, BOM, trailing whitespace, final newline
echo "==> EditorConfig whitespace rules"
while IFS= read -r -d '' file; do
    case "$file" in
        *.ts | *.vue | *.js | *.mjs | *.css | *.html | *.json | *.yml | *.yaml | *.md | *.sh | \
            .editorconfig | .gitignore | .gitattributes) ;;
        *) continue ;;
    esac
    [[ -f "$file" ]] || continue
    if $check; then
        normalized "$file" | cmp -s - "$file" || {
            echo "Not formatted: $file"
            failed=true
        }
    else
        content="$(normalized "$file" && echo .)"
        printf '%s' "${content%.}" >"$file"
    fi
done < <(
    if [[ -n "$since" ]]; then
        printf '%s\0' "${changed[@]}"
    else
        git ls-files -z --cached --others --exclude-standard
    fi
)

if $failed; then
    echo
    echo "Formatting problems found. Run 'scripts/format.sh' to fix them." >&2
    exit 1
fi
echo "Formatting OK."
