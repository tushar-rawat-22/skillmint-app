-- SkillMint forward repair: restore V11 recruiter cleanup omitted by V14.
-- This changes only the protected account-deletion preparation function.
begin;

create or replace function public.prepare_account_deletion(target_user_id uuid)
returns table (
  profiles_deleted integer,
  resume_analyses_deleted integer,
  job_matches_deleted integer,
  career_snapshots_deleted integer,
  beta_feedback_deleted integer,
  active_resume_selections_deleted integer,
  verified_absent boolean
)
language plpgsql
security definer
set search_path = pg_catalog
as $$
begin
  if target_user_id is null then
    raise exception 'Target account is required' using errcode = '22004';
  end if;

  delete from public.candidate_job_lifecycle where user_id = target_user_id;
  delete from public.recruiter_role_evidence_maps where user_id = target_user_id;
  delete from public.proof_briefs where user_id = target_user_id;
  delete from public.candidate_evidence_reviews where user_id = target_user_id;
  delete from public.account_personas where user_id = target_user_id;

  with deleted as (
    delete from public.active_resume_selections where user_id = target_user_id returning 1
  ) select pg_catalog.count(*)::integer into active_resume_selections_deleted from deleted;
  with deleted as (
    delete from public.resume_analyses where user_id = target_user_id returning 1
  ) select pg_catalog.count(*)::integer into resume_analyses_deleted from deleted;
  with deleted as (
    delete from public.job_matches where user_id = target_user_id returning 1
  ) select pg_catalog.count(*)::integer into job_matches_deleted from deleted;
  with deleted as (
    delete from public.career_snapshots where user_id = target_user_id returning 1
  ) select pg_catalog.count(*)::integer into career_snapshots_deleted from deleted;
  with deleted as (
    delete from public.profiles where id = target_user_id returning 1
  ) select pg_catalog.count(*)::integer into profiles_deleted from deleted;
  with deleted as (
    delete from public.beta_feedback where user_id = target_user_id returning 1
  ) select pg_catalog.count(*)::integer into beta_feedback_deleted from deleted;

  verified_absent := not exists (
    select 1 from public.account_personas where user_id = target_user_id
    union all select 1 from public.proof_briefs where user_id = target_user_id
    union all select 1 from public.candidate_job_lifecycle where user_id = target_user_id
    union all select 1 from public.recruiter_role_evidence_maps where user_id = target_user_id
    union all select 1 from public.candidate_evidence_reviews where user_id = target_user_id
    union all select 1 from public.active_resume_selections where user_id = target_user_id
    union all select 1 from public.profiles where id = target_user_id
    union all select 1 from public.resume_analyses where user_id = target_user_id
    union all select 1 from public.job_matches where user_id = target_user_id
    union all select 1 from public.career_snapshots where user_id = target_user_id
    union all select 1 from public.beta_feedback where user_id = target_user_id
  );

  if not verified_absent then
    raise exception 'Account data cleanup verification failed' using errcode = 'P0001';
  end if;

  return next;
end;
$$;

alter function public.prepare_account_deletion(uuid) owner to postgres;
revoke all on function public.prepare_account_deletion(uuid)
from public, anon, authenticated, service_role;
grant execute on function public.prepare_account_deletion(uuid)
to service_role;

commit;
