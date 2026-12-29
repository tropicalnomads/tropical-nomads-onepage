create table social_push_device (
  id uuid primary key default gen_random_uuid(),
  actor_id text not null,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  language text not null check (language in ('en', 'pt'))
);

create table social_post_reminder (
  post_id text not null references social_post(id) on delete cascade,
  device_id uuid not null references social_push_device(id) on delete cascade,
  enabled_at timestamptz not null default clock_timestamp(),
  primary key (post_id, device_id)
);

create index social_post_reminder_device on social_post_reminder(device_id);

create table social_reminder_delivery (
  id uuid not null unique default gen_random_uuid(),
  post_id text not null,
  device_id uuid not null,
  publish_at timestamptz not null,
  minutes_before integer not null check (minutes_before in (5, 60)),
  state text not null check (state in ('attempted', 'retry', 'sent', 'closed')),
  attempts integer not null check (attempts between 1 and 3),
  retry_at timestamptz,
  primary key (post_id, device_id, publish_at, minutes_before),
  foreign key (post_id, device_id) references social_post_reminder(post_id, device_id) on delete cascade
);

alter table social_post add column reminder_schedule_since timestamptz not null default now();

-- A real schedule edit establishes a new cutoff; unrelated edits do not.
-- A terminal post permanently stops existing opt-ins, even if later reopened.
create function update_social_reminder_schedule() returns trigger language plpgsql as $$
begin
  if row(old.document->>'scheduledOn', old.document->>'hour', old.document->>'timezone')
      is distinct from row(new.document->>'scheduledOn', new.document->>'hour', new.document->>'timezone') then
    new.reminder_schedule_since := clock_timestamp();
  end if;
  if new.document->>'status' in ('posted', 'skipped')
      or coalesce(new.document->>'liveUrl', '') <> ''
      or jsonb_path_exists(new.document, '$.channelPosts.* ? (@.status == "posted")') then
    delete from social_post_reminder where post_id = new.id;
  end if;
  return new;
end;
$$;

create trigger social_reminder_schedule
before update of document on social_post
for each row execute function update_social_reminder_schedule();
