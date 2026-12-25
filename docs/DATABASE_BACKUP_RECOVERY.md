# Database Backup & Recovery

## Automated Daily Backup (`pg_dump`)
```bash
pg_dump "$DATABASE_URL" --format=custom --no-owner --file="skillforge_$(date +%Y%m%d_%H%M%S).dump"
```
Store backups encrypted in off-host object storage (e.g., S3/R2/Backblaze B2) with a retention policy.

## Restore Verification
Test restores periodically against a **disposable staging database** (never production):
```bash
pg_restore --clean --if-exists --no-owner --dbname="$STAGING_DATABASE_URL" skillforge_backup.dump
```

## Migration Rollback & Recovery
1. Take a `pg_dump` snapshot before every production migration.
2. Prisma migrations are forward-only; to roll back a schema change, deploy a new corrective migration or restore the pre-migration snapshot.
3. For connection pooling under load, configure PgBouncer in transaction mode (or managed pooler) and set `connection_limit` appropriately on `DATABASE_URL`.
