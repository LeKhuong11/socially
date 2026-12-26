-- Apply the additive change before db push on databases with existing messages.
DO $$
BEGIN
  IF to_regclass('"Message"') IS NOT NULL THEN
    ALTER TABLE "Message" ADD COLUMN IF NOT EXISTS "clientMessageId" UUID;
    CREATE UNIQUE INDEX IF NOT EXISTS "Message_conversationId_senderId_clientMessageId_key"
      ON "Message" ("conversationId", "senderId", "clientMessageId");
  END IF;
END
$$;
