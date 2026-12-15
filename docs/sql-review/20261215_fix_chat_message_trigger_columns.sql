-- 7Salah Scholar V27 — chat trigger compatibility repair
-- Prepared from read-only inspection of the linked production schema on 2026-12-15.
-- REVIEW ONLY: this file has NOT been applied to any Supabase database.
--
-- Live schema facts:
--   public.messages uses conversation_id (not conv_id).
--   messages_reply_guard() referenced NEW.conv_id and m.conv_id.
--   touch_conv() referenced NEW.conv_id.
--   Active AFTER INSERT triggers included both msg_touch -> touch_conv()
--   and trg_touch_conversation_on_message -> touch_conversation_on_message().
--
-- Scope:
--   1) Correct reply validation to use conversation_id.
--   2) Remove the redundant legacy msg_touch trigger. The canonical
--      trg_touch_conversation_on_message trigger already updates last_at
--      and last_message_preview using conversation_id.
--
-- This migration does not alter rows, IDs, RLS policies, grants, or auth.
-- Apply only after backup and a separately reviewed maintenance window.

BEGIN;

CREATE OR REPLACE FUNCTION public.messages_reply_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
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
END;
$function$;

-- touch_conv() is legacy and its trigger duplicates the canonical timestamp
-- and preview trigger. Remove only the obsolete trigger attachment.
DROP TRIGGER IF EXISTS msg_touch ON public.messages;

COMMIT;

-- Post-apply verification (run separately; read-only):
-- SELECT t.tgname, p.proname, pg_get_triggerdef(t.oid)
-- FROM pg_trigger t
-- JOIN pg_class c ON c.oid = t.tgrelid
-- JOIN pg_proc p ON p.oid = t.tgfoid
-- JOIN pg_namespace n ON n.oid = c.relnamespace
-- WHERE n.nspname = 'public'
--   AND c.relname = 'messages'
--   AND NOT t.tgisinternal
-- ORDER BY t.tgname;
--
-- Expected:
--   messages_reply_guard -> messages_reply_guard()
--   trg_touch_conversation_on_message -> touch_conversation_on_message()
--
-- Do not drop public.touch_conv() until confirming no other dependencies.
