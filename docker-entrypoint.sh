#!/bin/sh
# Fix ownership of the persistent volume mount, then drop to the app user.
# Railway bind-mounts volumes as root; the app runs as nextjs (uid 1001).
set -e

if [ "$(id -u)" = "0" ]; then
  mkdir -p /app/data /app/storage /app/backups
  chown -R nextjs:nodejs /app/data /app/storage /app/backups
  exec su-exec nextjs:nodejs "$@"
fi

exec "$@"
