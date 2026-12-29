# Weekly Encrypted Database Backup Setup

> **Security rule:** Never commit `.env`, database URLs, or backup dumps into any public repository.

## Option A — Private GitHub Actions Encrypted Backup (included)
1. Ensure this repository is **private**.
2. In GitHub **Settings → Secrets and variables → Actions**, add:
   - `SUPABASE_DB_URL`: Postgres connection string from Supabase → *Settings → Database*.
   - `BACKUP_ENCRYPTION_PASSPHRASE`: A strong random passphrase (store it in your password manager).
3. The workflow at `.github/workflows/weekly-supabase-backup.yml` runs every **Sunday at 02:00 UTC**, runs `pg_dump`, encrypts the dump with **AES-256 (GPG)**, and stores only the encrypted `.dump.gpg` artifact for 30 days.
4. To restore a backup:
   ```bash
   gpg --decrypt dayledger-YYYY-MM-DD.dump.gpg > dayledger.dump
   pg_restore --clean --no-owner --dbname="$SUPABASE_DB_URL" dayledger.dump
   ```

## Option B — Supabase Pro Scheduled Backups
If you upgrade to Supabase Pro, automated daily backups with Point-in-Time Recovery (PITR) are enabled automatically in the Supabase Dashboard.

## Seed the first Admin email
Run this once in your Supabase SQL Editor (replace with your own email):
```sql
insert into public.allowed_emails (email, is_admin, note)
values ('you@yourdomain.com', true, 'Owner / Admin')
on conflict (email) do update set is_admin = true;
```
