# Agile workflow checklist (Phase 3, section 5)

These steps happen on GitHub and Jira, so they must be done by the team. Evidence is the repository history.

## 1. GitHub setup (once, by the repo owner)
* Settings -> Branches -> Add rule for `main`: **Require a pull request before merging**, **Require 1 approval**.
* Add teammates as collaborators. A PR template is already in `.github/pull_request_template.md`.

## 2. Branch and PR flow (for every task)
```bash
git checkout main && git pull
git checkout -b feature/MAB-23-testing        # MAB-23 = the Jira ticket id
git add -A && git commit -m "MAB-23 verify tests and integration"
git push -u origin feature/MAB-23-testing
# open a Pull Request on GitHub, a teammate reviews and approves, then merge
```
Move the Jira ticket To Do -> In Progress -> Code Review -> Done as you go.

## 3. Suggested tickets (one branch and one PR each; adjust the keys and points)
| Ticket | Branch | Points |
|---|---|---|
| Database schema, migration and seed | `feature/MAB-20-database` | 5 |
| Auth API (JWT, RBAC) | `feature/MAB-2-auth-api` | 5 |
| Slot and booking APIs | `feature/MAB-7-booking-api` | 8 |
| Admin and doctor APIs | `feature/MAB-10-admin-doctor-api` | 5 |
| Design patterns and justification doc | `feature/MAB-19-design-patterns` | 2 |
| Unit tests | `feature/MAB-23-unit-tests` | 3 |
| Integration tests | `feature/MAB-23-integration-tests` | 5 |
| Docker Compose setup | `feature/MAB-24-docker` | 3 |
| Frontend: auth and patient screens | `feature/MAB-22-ui-patient` | 8 |
| Frontend: doctor and admin screens | `feature/MAB-22-ui-admin-doctor` | 8 |

## 4. Before submitting
* Sprint board shows every ticket Done with its story points; take a screenshot.
* Merged PRs list shows reviews/approvals; no direct commits on `main`.
* Every member ran `docker compose up --build` successfully (write the date and name in the PR).
