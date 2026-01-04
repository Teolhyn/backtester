-- Add column as nullable first
alter table "user" add column "subscriptionTier" text;

-- Set default value for existing rows
update "user" set "subscriptionTier" = 'free' where "subscriptionTier" is null;

-- Now make it NOT NULL with DEFAULT
alter table "user" alter column "subscriptionTier" set not null;
alter table "user" alter column "subscriptionTier" set default 'free';