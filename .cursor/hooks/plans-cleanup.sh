#!/usr/bin/env bash
# Plans cleanup hook — regenerates INDEX.md when session ends or a plan is edited.
# Triggered by: sessionEnd, afterFileEdit (when file is under .claude/docs/plans/)

set -e

PLANS_DIR=".claude/docs/plans"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
INDEX_FILE="$PROJECT_ROOT/${PLANS_DIR}/INDEX.md"

# For afterFileEdit: only run if the edited file is in plans/
input=$(cat 2>/dev/null || true)
if [[ -n "$input" ]]; then
  file_path=$(echo "$input" | grep -o '"file_path"[[:space:]]*:[[:space:]]*"[^"]*"' | head -1 | sed 's/.*: *"\(.*\)".*/\1/')
  if [[ -n "$file_path" ]] && [[ "$file_path" != *"docs/plans"* ]]; then
    exit 0
  fi
fi

cd "$PROJECT_ROOT"
[[ -d "$PLANS_DIR" ]] || exit 0

# Domain descriptions (keyed by folder name)
get_desc() {
  case "$1" in
    admin) echo "Admin panel, metrics, refine workflows." ;;
    auth) echo "Authentication, signup, login." ;;
    calendar) echo "Calendar view, mobile responsive, email integration." ;;
    infrastructure) echo "Monorepo, production, Supabase, audits, shared code, performance." ;;
    projects) echo "Projects feature." ;;
    tags) echo "Tags feature, inline creation." ;;
    tasks) echo "Tasks, due dates, completion notes, recurrence, subtasks, milestones, digest." ;;
    ux) echo "Best practices, brand guidelines, styling, consolidation, stats placement." ;;
    *) echo "(No description)" ;;
  esac
}

{
  echo "# Plans Index"
  echo ""
  echo "Plans are organized by domain. Use this index to find plans quickly."
  echo ""
  echo "## Active / Recent"
  echo ""

  if [[ -d "${PLANS_DIR}/tasks" ]]; then
    count=0
    for f in $(ls -1 "${PLANS_DIR}"/tasks/*.md 2>/dev/null | sort -r); do
      [[ -f "$f" ]] || continue
      [[ $count -ge 4 ]] && break
      f=$(basename "$f")
      base="${f%.md}"
      title=$(echo "$base" | sed 's/^[0-9]*-[0-9]*-[0-9]*-//' | sed 's/-/ /g')
      echo "- [$title](tasks/$f)"
      ((count++)) || true
    done
  fi

  echo ""
  echo "## By Domain"
  echo ""

  for domain in admin auth calendar infrastructure projects tags tasks ux; do
    dir="${PLANS_DIR}/${domain}"
    [[ -d "$dir" ]] || continue
    echo "### ${domain}/"
    echo ""
    get_desc "$domain"
    echo ""
    for f in "$dir"/*.md; do
      [[ -f "$f" ]] || continue
      echo "- $(basename "$f")"
    done 2>/dev/null | sort
    echo ""
  done
} > "$INDEX_FILE"

exit 0
