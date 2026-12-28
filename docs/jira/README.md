# Jira (project MAB) — how to finish it

## Status (done through the Jira connector)
Tickets MAB-1..MAB-23 are Done; MAB-24 (deployment + final demo) is In Progress until the app is deployed.
Jira keys have no zero padding (MAB-1, not MAB-01). The board workflow has no *Code Review* status:
Board -> ... -> Board settings -> Columns -> add *Code Review* between In Progress and Done (the Phase 3 PDF asks for it).
Sprints 1-4 are still *future*: Start Sprint 1, complete it, then 2, 3, 4 so the sprint report shows closed points.

## 1) Bulk import (only if tickets are missing - they already exist)
Jira -> Project settings -> ... -> Import work items from CSV -> upload `jira-import.csv`.
Map columns: Summary, Issue Type, Story Points, Assignee, Sprint, Status, Labels, Description.
(If Status/Sprint do not map, import anyway, then drag tickets into Sprints 1-4 on the board.)
Your board already has MAB-1..24: import only if some are missing; otherwise just update them.

## 2) Sprints
Sprint 1 = 29 pts, Sprint 2 = 27, Sprint 3 = 33, Sprint 4 = 13 (total 102). Start and complete each sprint
so the Burndown / "Closed Story Points" shows on the board, then screenshot it.

## 3) Ticket lifecycle
To Do -> In Progress -> Code Review -> Done. Put the ticket key in every branch, commit and PR title.
Branch names per ticket are in `branches.txt`.

## 4) GitHub link
Jira -> Project settings -> Apps -> GitHub for Jira (connect repo). Keys in branch/PR names then show on tickets.

## 5) Screenshots to submit
Backlog, active sprint board with all tickets Done, sprint report (closed points), merged PR list.
