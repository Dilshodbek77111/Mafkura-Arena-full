# Phase 11 — Admin control center

- Unified admin navigation: overview, questions, packs, verification, complaints.
- Question CRUD uses existing permission-checked admin quiz endpoints.
- Pack builder enforces 30 distinct active questions before creation; publishing remains server-validated.
- Verification queue uses the existing document-review API and shows attempt/SLA metadata.
- Complaint queue uses the existing moderation API.
- No secrets are stored in the frontend.
