# Phase 7 — Public certificate verification

## Implemented
- Public unauthenticated `GET /api/v1/certificates/verify/:code` endpoint.
- UUID format validation and generic not-found response.
- Verifies both 3000/7500 point milestone certificates and 10-day cycle certificates.
- Exposes only first name and last-name initial for holder privacy.
- Public `/certificate/[code]` page displays validity, certificate type, issue date and code.
- Browser print flow can save the certificate page as PDF; no server-side PDF file is generated.

## Validation status
- Source review completed.
- Full TypeScript/Jest/Next production build and PostgreSQL query execution remain unverified because dependencies and a database are not available in this environment.
