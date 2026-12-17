create table production (
  id text primary key,
  version integer not null,
  party_id text,
  document jsonb not null
);

create unique index lookup_productionbyid on production (id);
create index lookup_productionsbyparty on production (party_id);
