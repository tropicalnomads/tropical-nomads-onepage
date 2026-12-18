create table bookings_desk (
  id text primary key,
  version integer not null,
  document jsonb not null
);
