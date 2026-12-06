-- Run once in the Supabase SQL editor, BEFORE deploying the backend that
-- uses it. Lets the admin switch an employee's dashboard access off and on.
-- Existing accounts stay active.

alter table users add column if not exists is_active boolean not null default true;
