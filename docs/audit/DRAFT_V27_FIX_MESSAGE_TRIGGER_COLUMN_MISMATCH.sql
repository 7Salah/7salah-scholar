-- DRAFT ONLY — DO NOT APPLY TO PRODUCTION.
-- Proposed repair for the legacy messages.conv_id -> conversation_id mismatch.
-- Requires a restored/staging database and explicit review before execution.
--
-- Expected live shape:
--   public.messages.conversation_id exists; public.messages.conv_id does not.
--   public.touch_conversation_on_message() already updates conversations using
--   NEW.conversation_id and NEW.created_at/body.
--
-- This draft intentionally preserves the existing modern timestamp/preview
-- trigger and removes only the obsolete duplicate msg_touch trigger.

BEGIN;

DO $preflight$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'messages'
      AND column_name = 'conversation_id'
  ) THEN
    RAISE EXCEPTION 'Preflight failed: public.messages.conversation_id is missing';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'messages'
      AND column_name = 'conv_id'
  ) THEN
    RAISE EXCEPTION 'Preflight failed: legacy public.messages.conv_id still exists; reconcile schema before applying';
  END IF;

  IF to_regprocedure('public.touch_conversation_on_message()') IS NULL THEN
    RAISE EXCEPTION 'Preflight failed: modern touch function is missing';
  END IF;
END
$preflight$;

CREATE OR REPLACE FUNCTION public.messages_reply_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.reply_to IS NOT NULL THEN
    IF NEW.reply_to = NEW.id
       OR NOT EXISTS (
         SELECT 1
         FROM public.messages AS m
         WHERE m.id = NEW.reply_to
           AND m.conversation_id = NEW.conversation_id
       )
    THEN
      RAISE EXCEPTION 'reply target must be a message in the same conversation';
    END IF;
  END IF;

  RETURN NEW;
END
$function$;

-- Remove the obsolete duplicate trigger that calls touch_conv()/NEW.conv_id.
DROP TRIGGER IF EXISTS msg_touch ON public.messages;

-- Recreate exactly one AFTER INSERT trigger using the modern column/function.
DROP TRIGGER IF EXISTS trg_touch_conversation_on_message ON public.messages;
CREATE TRIGGER trg_touch_conversation_on_message
  AFTER INSERT ON public.messages
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_conversation_on_message();

COMMIT;

-- Post-apply verification (run in staging):
-- 1) messages has conversation_id and does not have conv_id.
-- 2) messages_reply_guard definition contains m.conversation_id = NEW.conversation_id.
-- 3) exactly one AFTER INSERT trigger on messages calls touch_conversation_on_message().
-- 4) no trigger on messages calls touch_conv().
-- 5) test ordinary message insert, valid same-conversation reply, invalid cross-conversation reply,
--    last_at/last_message_preview update, RLS denial for non-members, and Realtime delivery.
--
-- Rollback plan must be prepared from the exact pre-migration function/trigger
-- definitions captured in the target environment. Do not restore the stale
-- conv_id references when the live table has conversation_id.
