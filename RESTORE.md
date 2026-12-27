# FLOREA — Neon PostgreSQL Backup / Restore Guide

## Backup Script (`scripts/backup.js`)

Creates a full SQL backup of the Neon database using `pg_dump`.

### Prerequisites

1. Install PostgreSQL client tools (includes `pg_dump`):
   - **Windows:** Download from https://www.postgresql.org/download/windows/ and add `pg_dump.exe` to PATH.
   - **macOS:** `brew install postgresql`
   - **Linux:** `sudo apt-get install postgresql-client`

2. Ensure `DATABASE_URL` is set in `.env` (server-side only, never committed to Git).

### Running Backup

```powershell
node scripts/backup.js
```

Output example:
```
BACKUP COMPLETED:
  File: C:\Users\admin\Desktop\FLOREA\backups\florea_backup_20261226_033000.sql
  Date: 2026-12-26T03:30:00.000Z
  Size: 2.45 MB
  Tables: 7 (accounts, orders, bookings, reviews, products, auth_sessions, password_resets)
```

### What is NOT printed

- `DATABASE_URL` value is never shown in terminal output.
- Passwords/connection secrets are never logged.
- Error messages are sanitized to avoid leaking connection strings.

### Backup File Location

All backups are stored in the `backups/` folder at the project root:
```
FLOREA/
  backups/
    florea_backup_20261226_033000.sql
    florea_backup_20261226_040000.sql
```

### Check Backup File

```powershell
# List backup files with size and date
Get-ChildItem backups/ | Sort-Object LastWriteTime -Descending

# Check a specific file size
(Get-Item "backups\florea_backup_*.sql").Length / 1MB
```

---

## Restore Guide (`RESTORE.md`)

### WARNING

Restoring will OVERWRITE existing data in the target database. Do not run on production without explicit permission.

### Prerequisites

1. `pg_dump` and `psql` must be installed and in PATH.
2. Target `DATABASE_URL` must be set in `.env`.

### Restore Command

```powershell
# Restore a backup file to Neon
psql "$DATABASE_URL" -1 -f "backups\florea_backup_YYYYMMDD_HHMMSS.sql"
```

- `-1` wraps the restore in a single transaction (all or nothing).
- `-f` specifies the backup SQL file.

### Restore Steps

1. List available backups:
   ```powershell
   Get-ChildItem backups/ | Sort-Object LastWriteTime -Descending
   ```

2. Choose a backup file and run:
   ```powershell
   $env:DATABASE_URL = "postgresql://..."  # from .env, do not print
   psql "$env:DATABASE_URL" -1 -f "backups\florea_backup_20261226_033000.sql"
   ```

3. Verify restore:
   ```powershell
   node -e "import { pool, query } from './db.js'; query('SELECT COUNT(*) FROM accounts').then(r=>console.log('accounts:', r.rows[0].count)).finally(()=>pool.end())"
   ```

### Safety Rules

- **Never** run `DROP`, `TRUNCATE`, or `DELETE` before restore unless explicitly required.
- **Never** print `DATABASE_URL` or credentials to terminal.
- **Always** take a backup before restoring.
- Restore is **not** executed automatically; user permission required.

---

## Files Created

| File | Purpose |
|------|---------|
| `scripts/backup.js` | Backup script using `pg_dump` |
| `RESTORE.md` | Restore instructions |

---

## Data Protected (No Changes)

- 25 accounts
- 15 orders
- 18 bookings
- 6 reviews
- 18 products
- 21 auth_sessions
- 0 password_resets

No `DROP`, `TRUNCATE`, or `DELETE` commands are used in the backup script. No data is modified.

## Next Step

To run a real backup, install PostgreSQL client tools (`pg_dump`), then run:
```powershell
node scripts/backup.js
```
