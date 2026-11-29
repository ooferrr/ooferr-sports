-- Ooferr Sports: add the News, Broadcaster and Head roles.
-- For a project that is ALREADY running. Run STEP 1 on its own, wait for "Success",
-- then run STEP 2 as a separate query (Postgres can't use a new value in the same run that adds it).

-- ===== STEP 1 =====
alter type user_role add value if not exists 'news';
alter type user_role add value if not exists 'broadcaster';
alter type user_role add value if not exists 'head';

-- ===== STEP 2 (run separately, after step 1) =====
-- Existing "admin" staff become "head", and member articles are removed (the site now has News only).
update users set role = 'head' where role = 'admin';
delete from posts where type = 'article';
