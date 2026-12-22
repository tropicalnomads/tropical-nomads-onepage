create table booking_mail_send (
  id text primary key,
  actor_id text not null,
  recipient text not null,
  subject text not null,
  status text not null,
  at text not null,
  document jsonb not null
);

create index lookup_bookingmailactor on booking_mail_send (actor_id, at);
