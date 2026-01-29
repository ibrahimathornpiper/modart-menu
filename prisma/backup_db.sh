#!/bin/bash

# --- CONFIGURATION ---
# New path based on your terminal output
SOURCE_DB="/home/ibrahimm/modartproj/modart-new/prisma/dev.db"

# We will create a 'backups' folder inside your prisma directory
BACKUP_DIR="/home/ibrahimm/modartproj/modart-new/prisma/backups"

RETENTION_DAYS=7
LOG_FILE="$BACKUP_DIR/backup_log.txt"

# Get current date
TIMESTAMP=$(date +"%Y-%m-%d_%H-%M-%S")
BACKUP_NAME="dev_backup_$TIMESTAMP.sqlite"
FULL_BACKUP_PATH="$BACKUP_DIR/$BACKUP_NAME"

# Ensure backup dir exists
mkdir -p "$BACKUP_DIR"

echo "[$(date)] Starting backup for $SOURCE_DB..." >> "$LOG_FILE"

# 1. Perform Safe Backup using SQLite CLI
# Note: Using full path to sqlite3 is safer in cron, usually /usr/bin/sqlite3
if /usr/bin/sqlite3 "$SOURCE_DB" ".backup '$FULL_BACKUP_PATH'"; then
    echo "[$(date)] SQLite dump successful." >> "$LOG_FILE"

    # 2. Compress the backup
    gzip "$FULL_BACKUP_PATH"
    echo "[$(date)] Compression successful: ${BACKUP_NAME}.gz" >> "$LOG_FILE"

    # 3. Cleanup files older than 7 days
    find "$BACKUP_DIR" -name "dev_backup_*.sqlite.gz" -mtime +$RETENTION_DAYS -delete
    echo "[$(date)] Cleanup complete." >> "$LOG_FILE"
else
    echo "[$(date)] ERROR: SQLite backup failed!" >> "$LOG_FILE"
    exit 1
fi

echo "------------------------------------------------" >> "$LOG_FILE"
