-- =========================================================
-- Ensure public.songs supports Telegram importer & streaming
-- Run in Supabase Dashboard -> SQL Editor if needed
-- =========================================================

ALTER TABLE public.songs
  ADD COLUMN IF NOT EXISTS file_id TEXT,
  ADD COLUMN IF NOT EXISTS file_unique_id TEXT;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'songs'
      AND column_name = 'telegram_file_id'
  ) THEN
    ALTER TABLE public.songs ALTER COLUMN telegram_file_id DROP NOT NULL;
  END IF;
END $$;

DROP INDEX IF EXISTS public.idx_songs_file_unique_id;
CREATE UNIQUE INDEX idx_songs_file_unique_id
  ON public.songs (file_unique_id);
