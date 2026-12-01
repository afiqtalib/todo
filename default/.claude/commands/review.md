---
description: Review code changes against project rules (read-only)
argument-hint: "[file, folder or leave empty for git diff]"
allowed-tools: Read, Grep, Glob, Bash(git diff:*), Bash(git status:*)
---

Use the `code-reviewer` agent to review: $ARGUMENTS

If no argument is given, review the current `git diff`.
Report findings only. Do not change any code.
