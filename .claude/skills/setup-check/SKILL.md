---
name: setup-check
description: Check that this machine has the tools and sessions needed to work on this repo (git, GitHub CLI, Node, pnpm, Docker, Supabase CLI, Claude Code) and that nothing hides AGENTS.md. Use on a new machine, when gh or git fails unexpectedly, or when asked to "check my setup".
---

# Setup check

Report what is missing and how to fix it. Never install or change anything without asking first.

## 1. Run the checks

Run this from the repo root in one Bash call. It works in Git Bash on Windows and in macOS shells.

```bash
cd "$(git rev-parse --show-toplevel)" || exit 1
repo=P4TTT0/b2b-catalog
ok() { echo "OK   | $1"; }
bad() { echo "FAIL | $1"; }

if git --version >/dev/null 2>&1; then ok "git $(git --version | cut -d' ' -f3)"; else bad "git not installed"; fi
[ -n "$(git config user.name)" ] && ok "git user.name" || bad "git user.name not set"
[ -n "$(git config user.email)" ] && ok "git user.email" || bad "git user.email not set"

if gh --version >/dev/null 2>&1; then
  ok "gh $(gh --version | head -1 | cut -d' ' -f3)"
  if gh auth status >/dev/null 2>&1; then
    ok "gh logged in"
    [ "$(gh api "repos/$repo" -q .permissions.push 2>/dev/null)" = true ] && ok "gh push access to $repo" || bad "gh has no push access to $repo"
  else
    bad "gh not logged in"
  fi
else
  bad "gh not installed"
fi

node_major=$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null)
want=$(node -p 'require("./package.json").engines.node.match(/\d+/)[0]' 2>/dev/null)
if [ -z "$node_major" ]; then bad "node not installed"
elif [ "$node_major" = "$want" ]; then ok "node $(node -v)"
else bad "node $(node -v), this repo needs $want.x"; fi

if pnpm --version >/dev/null 2>&1; then ok "pnpm $(pnpm --version)"; else bad "pnpm not installed"; fi

if docker --version >/dev/null 2>&1; then
  if docker info >/dev/null 2>&1; then ok "docker $(docker --version | cut -d' ' -f3 | tr -d ,) running"; else bad "docker installed but the daemon is not running"; fi
else
  bad "docker not installed"
fi

if pnpm exec supabase --version >/dev/null 2>&1; then ok "supabase CLI $(pnpm exec supabase --version)"; else bad "supabase CLI not available (run pnpm install)"; fi

if claude --version >/dev/null 2>&1; then ok "claude $(claude --version | cut -d' ' -f1)"; else bad "claude not on PATH"; fi

# Any of these files in the repo or above makes Claude Code ignore AGENTS.md.
# The personal ~/.claude/CLAUDE.md is a separate level and does not.
d=$(git rev-parse --show-toplevel 2>/dev/null || pwd)
found=0
while :; do
  for f in CLAUDE.md .claude/CLAUDE.md CLAUDE.local.md; do
    [ "$d/$f" -ef "$HOME/.claude/CLAUDE.md" ] && continue
    [ -f "$d/$f" ] && { bad "$d/$f hides AGENTS.md"; found=1; }
  done
  p=$(dirname "$d"); [ "$p" = "$d" ] && break; d=$p
done
[ $found = 0 ] && ok "no CLAUDE.md hiding AGENTS.md"
```

## 2. Report

Show a table with one row per check: status, check and, for each failure, the fix below. If everything passes, say so in one line. Then offer to run the fixes that need no user input, one at a time, and wait for an answer.

| Failure | Windows | macOS |
|---------|---------|-------|
| git not installed | `winget install --id Git.Git` | `brew install git` |
| git user.name / user.email not set | `git config --global user.name "Name"` and `git config --global user.email "email"` | same |
| gh not installed | `winget install --id GitHub.cli` | `brew install gh` |
| gh not logged in | `gh auth login` (interactive: the user runs it with `! gh auth login`) | same |
| no push access | Ask P4TTT0 to add the account as a collaborator | same |
| node not installed or wrong major | `winget install --id OpenJS.NodeJS.LTS` | `brew install node@22` |
| pnpm not installed | `npm install -g pnpm` (or `corepack enable`) | `brew install pnpm` |
| docker not installed | `winget install --id Docker.DockerDesktop` | `brew install --cask docker` |
| docker daemon not running | Start Docker Desktop (needs WSL 2) | Start Docker Desktop |
| supabase CLI not available | `pnpm install` | `pnpm install` |
| claude not on PATH | `irm https://claude.ai/install.ps1 \| iex` in PowerShell | `curl -fsSL https://claude.ai/install.sh \| bash` |
| CLAUDE.md hides AGENTS.md | Move its content to AGENTS.md or delete it; never commit a CLAUDE.md | same |

After installing a tool on Windows, the terminal must be restarted before the new command is on PATH.
