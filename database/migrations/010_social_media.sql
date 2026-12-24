create table social_post (
  id text primary key,
  version integer not null,
  party_id text not null,
  document jsonb not null
);

create table social_invite (
  id text primary key,
  document jsonb not null
);

create table social_assignment (
  id text primary key,
  user_id text not null,
  party_id text not null,
  document jsonb not null
);

create table social_asset (
  id text primary key,
  post_id text not null,
  document jsonb not null
);

create table social_extra (
  id text primary key,
  party_id text not null,
  document jsonb not null
);

create unique index lookup_socialpostbyid on social_post (id);
create index lookup_socialpostsbyparty on social_post (party_id);
create unique index lookup_socialinvitebyid on social_invite (id);
create unique index lookup_socialassignmentbyid on social_assignment (id);
create index lookup_socialassignmentsbyuser on social_assignment (user_id);
create index lookup_socialassignmentsonparty on social_assignment (party_id);
create unique index lookup_socialassetbyid on social_asset (id);
create index lookup_socialassetsbypost on social_asset (post_id);
create unique index lookup_socialextrabyid on social_extra (id);
create index lookup_socialextrasbyparty on social_extra (party_id);
