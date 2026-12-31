# Tailscale Serve deployment (private HTTPS)

1. Run the container bound to loopback (`deploy/docker-compose.yml` maps `127.0.0.1:8787` only).
   Provide runtime variables through your process manager or compose `environment` overrides; keep
   credentials out of the repository. See `deploy/env.example` for the variable names.
2. Publish it to the tailnet only — never use Funnel, never open public or LAN ports:

   ```sh
   tailscale serve --bg --https=443 http://127.0.0.1:8787
   tailscale serve status
   ```

3. Sign in with the local account created through `POST /api/v1/auth/bootstrap` (first run only).
4. Put automated backups on a timer (systemd timer or cron) running `deploy/scripts/backup.sh`.
5. Restore drill: `deploy/scripts/restore.sh backups/<stamp> /tmp/restore.db /tmp/restore-uploads` and verify with `PRAGMA integrity_check` plus a sign-in against a server started on the restored files.
