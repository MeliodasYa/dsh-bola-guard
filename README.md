# dsh-bola-guard

Zero-token IDOR / Broken Object-Level Authorization (BOLA) auditor for Express, Next.js, Prisma, Django, FastAPI and SQLAlchemy: flags route handlers querying or mutating records by req.params.id / request path ID alone without userId/tenantId scoping or policy checks, plus a scoped-query generator.

Built for **DeepSeek Harness (`dsh`)**: zero npm dependencies, zero LLM tokens, owner-only API routes.

## Agent tools

- `bola_guard_scan`: Scan JS/TS and Python route handlers/repositories for IDOR/BOLA: unscoped primary-key lookups, unscoped delete/update by ID, tenantId trusted from client payload, and sequential numeric IDs.
- `bola_guard_generate_queries`: Generate ownership-scoped CRUD helpers (Prisma + Django/SQLAlchemy) from 'entity:scope1,scope2', e.g. 'order:tenantId,userId'.

## Develop

```bash
npm run check
```

## License

MIT
