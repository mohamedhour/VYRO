-- Review package only. Do not run until the live schema and admin plan are approved.
-- Every account receives the least-privileged default. This does not promote anyone.
ALTER TABLE users
  ADD COLUMN is_admin TINYINT(1) NOT NULL DEFAULT 0 AFTER password_hash;
