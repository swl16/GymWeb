-- Keep card credentials out of saved payment information. No card records are deleted.
begin;
update public."SavedCard" set cvv = null where cvv is not null;
alter table public."SavedCard" drop constraint if exists "SavedCard_cvv_check";
alter table public."SavedCard" add constraint "SavedCard_cvv_check" CHECK (cvv IS NULL);
comment on column public."SavedCard".cvv is 'Not stored. CVV is transient form input only.';
commit;
notify pgrst, 'reload schema';
