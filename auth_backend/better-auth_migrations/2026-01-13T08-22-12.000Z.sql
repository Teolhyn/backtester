-- Add Stripe integration fields to user table
-- Migration: 2026-01-13T08-22-12.000Z

-- Add stripe_customer_id column (unique constraint for 1-to-1 relationship)
ALTER TABLE "user" ADD COLUMN "stripe_customer_id" text UNIQUE;

-- Create index for faster lookups by Stripe customer ID
CREATE INDEX "user_stripe_customer_id_idx" ON "user" ("stripe_customer_id");

-- Add stripe_subscription_id column (current active subscription)
ALTER TABLE "user" ADD COLUMN "stripe_subscription_id" text;

-- Add stripe_subscription_status column (active, canceled, past_due, etc.)
ALTER TABLE "user" ADD COLUMN "stripe_subscription_status" text;

-- Add comments for documentation
COMMENT ON COLUMN "user"."stripe_customer_id" IS 'Stripe customer ID for subscription management';
COMMENT ON COLUMN "user"."stripe_subscription_id" IS 'Current active Stripe subscription ID';
COMMENT ON COLUMN "user"."stripe_subscription_status" IS 'Stripe subscription status (active, canceled, past_due, incomplete, etc.)';
