#!/bin/sh
# Adds (or replaces) the monthly House Planner backup in pau's crontab.
# Runs on the 1st of each month at 04:17 (server time, Europe/Madrid).
set -e
line='17 4 1 * * /usr/bin/python3 /home/pau/house-planner-backup/house_planner_backup.py >> /home/pau/house-planner-backup/backup.log 2>&1'
{ crontab -l 2>/dev/null | grep -v house_planner_backup || true; echo "$line"; } | crontab -
crontab -l
