#!/usr/bin/env bash
# PostToolUse hook: formats the file Claude just edited (code with Biome, Markdown with rumdl).
# Formatting is best effort: a file that doesn't parse yet, or a missing formatter, never fails the edit.

command -v jq >/dev/null || {
    echo "format hook: install jq" >&2
    exit 1
}

file=$(jq -r '.tool_input.file_path // empty')
root=${CLAUDE_PROJECT_DIR:-$PWD}

# Only touch existing files inside this repository (not memory files, not /tmp).
[[ -n "$file" && -f "$file" && "$file" == "$root"/* ]] || exit 0

case "$file" in
*.ts | *.tsx | *.js | *.jsx | *.json | *.jsonc | *.css)
    # Biome resolves biome.json from the repository root, so run it from there.
    [[ -f "$root/node_modules/.bin/biome" ]] &&
        (cd "$root" && ./node_modules/.bin/biome format --write "$file" >/dev/null 2>&1)
    ;;
*.md)
    command -v rumdl >/dev/null && (cd "$root" && rumdl fmt "$file" >/dev/null 2>&1)
    ;;
esac
exit 0
