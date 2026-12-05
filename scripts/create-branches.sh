#!/usr/bin/env bash
# Creates one feature branch per Jira ticket from main (names from docs/jira/branches.txt).
# Usage: git checkout main && bash scripts/create-branches.sh
set -e
while read -r key branch; do
  git rev-parse --verify "$branch" >/dev/null 2>&1 || git branch "$branch" main
  echo "$key -> $branch"
done < docs/jira/branches.txt
echo "Now: git checkout <branch>, make/commit your changes (message starts with the ticket key), git push -u origin <branch>, open a PR."
