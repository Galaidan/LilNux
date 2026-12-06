#!/usr/bin/env bash
# Stop hook: when Claude tries to finish, run the unit tests. If any fail, send it back once
# to fix them or tell the user why they are red. The second attempt always goes through
# (stop_hook_active), so a deliberately red test in the middle of TDD can't trap the session.
input=$(cat)
if printf '%s' "$input" | grep -Eq '"stop_hook_active"[[:space:]]*:[[:space:]]*true'; then
  exit 0
fi
command -v node >/dev/null 2>&1 || exit 0
cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0
if out=$(node --test tests/ck/*.test.js 2>&1); then
  exit 0
fi
{
  echo "Unit tests fail (node --test tests/ck/*.test.js). Fix them before finishing, or tell the user why they are red."
  printf '%s\n' "$out" | grep -E '^not ok|^# (pass|fail) ' | head -20
} >&2
exit 2
