/*
  # Add Attachment Support to Quiz Content Items

  1. Changes
    - Add `document_url` column for document attachments (PDFs, docs, etc.)
    - Add `image_url` column for image attachments (photos, screenshots, etc.)
    - Add `attachment_type` column to track the type of attachment (youtube_video, uploaded_video, document, image, none)
  
  2. Notes
    - Existing `video_url` column will be used for both YouTube and uploaded videos
    - Multiple attachment types can be tracked using the attachment_type field
    - All columns are nullable to maintain backward compatibility
*/

DO $$
BEGIN
  -- Add document_url column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'quiz_content_items' AND column_name = 'document_url'
  ) THEN
    ALTER TABLE quiz_content_items ADD COLUMN document_url text;
  END IF;

  -- Add image_url column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'quiz_content_items' AND column_name = 'image_url'
  ) THEN
    ALTER TABLE quiz_content_items ADD COLUMN image_url text;
  END IF;

  -- Add attachment_type column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'quiz_content_items' AND column_name = 'attachment_type'
  ) THEN
    ALTER TABLE quiz_content_items ADD COLUMN attachment_type text DEFAULT 'none';
  END IF;
END $$;