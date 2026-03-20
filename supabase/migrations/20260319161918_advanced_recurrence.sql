-- Add recurrence_pattern column for Pro advanced recurrence patterns.
-- Stores jsonb with discriminated union: every_n_days | weekdays
-- Simple daily/weekly/monthly stays in recurrence_interval (free + Pro).
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS recurrence_pattern jsonb;
