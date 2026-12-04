# CloudLab — Database Backup & Restore Guide

## 1. Purpose

This document describes how to back up the CloudLab PostgreSQL database (`cloudlab_db`) and safely verify archive restorability using an isolated temporary database.

## 2. Create a Verified PostgreSQL Backup

Run the repository backup script from `~/cloudlab`:

```bash
cd ~/cloudlab
./scripts/db/backup_postgres.sh
```

What `backup_postgres.sh` performs:
1. Ensures `~/cloudlab-backups` exists with `chmod 700` and `umask 077`.
2. Runs `pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc` inside `cloudlab-postgres` to create `~/cloudlab-backups/cloudlab_db_YYYYMMDD_HHMMSS.dump`.
3. Runs `pg_restore --list` against the newly created archive to verify archive readability.

## 3. Safe Non-Destructive Restore Verification

Test any backup archive against a temporary database without touching the live `cloudlab_db`:

```bash
cd ~/cloudlab
./scripts/db/verify_restore.sh ~/cloudlab-backups/your-backup.dump
```

What `verify_restore.sh` performs:
1. Creates a uniquely named temporary database (`cloudlab_restore_verify_<timestamp>_<pid>`).
2. Restores the dump with `pg_restore -U "$POSTGRES_USER" -d <temp_db> --no-owner`.
3. Queries and displays row counts for `users`, `infrastructure_designs`, `architecture_shares`, and `deployment_jobs` so you can compare them against live database counts.
4. Automatically drops the temporary database via an `EXIT` trap.

## 4. Scope & Safety Rules

- Compare the reported `restored_*` row counts against live `cloudlab_db` counts to confirm completeness.
- Never overwrite live `cloudlab_db` unless performing an intentional, approved disaster-recovery procedure after taking a fresh safety backup.
- This procedure verifies PostgreSQL database restorability; it is not a full-VM or Redis/Grafana/Prometheus snapshot replacement.
