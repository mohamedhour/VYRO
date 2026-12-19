-- VYRO admin profile and session invalidation support.
-- Additive only; preserves all existing users and login hashes.
-- Preconditions: verify neither column exists on users before applying.

ALTER TABLE users
    ADD COLUMN profile_image_key VARCHAR(180) NULL AFTER email,
    ADD COLUMN auth_version INT UNSIGNED NOT NULL DEFAULT 0 AFTER is_admin;
