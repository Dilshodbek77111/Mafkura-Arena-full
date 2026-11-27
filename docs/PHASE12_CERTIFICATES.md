# Phase 12 — certificate verification and print-ready certificate

## Implemented
- Public certificate verification endpoint for point-milestone and 10-day cycle certificates.
- Corrected the public point-certificate response so `pointsAtIssue` comes from `points_at_issue` rather than the cycle-only correct-count field.
- Public certificate page supports browser print / Save as PDF.
- A4 landscape print layout with certificate framing, holder identity, tier/milestone, issue date and public code.
- Print controls are hidden from the printed/PDF result.

## Validation
- Source-level TypeScript syntax reviewed.
- Full dependency-backed build/test remains pending in a network-enabled environment.
- PostgreSQL integration remains pending against the project migration set.
