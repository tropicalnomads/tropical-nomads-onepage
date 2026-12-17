import pg from 'pg';
import { databaseSettings, sslConfig } from './settings.mjs';

const handle = '@shankarafestivalbr';
const instagram = 'https://www.instagram.com/shankarafestivalbr/';
const instagrams = JSON.stringify([{ handle, url: instagram }]);

const settings = databaseSettings();
if (!settings) {
  throw new Error('database settings are incomplete');
}
const client = new pg.Client({
  host: settings.host,
  port: settings.port,
  user: settings.user,
  password: settings.password,
  database: settings.database,
  ssl: sslConfig(settings.servername),
});
await client.connect();
try {
  const updated = await client.query(
    `update partner
     set handle = $2,
         instagram = $3,
         document = jsonb_set(
           jsonb_set(
             jsonb_set(document, '{handle}', to_jsonb($2::text)),
             '{instagram}',
             to_jsonb($3::text)
           ),
           '{instagrams}',
           $4::jsonb
         )
     where id = $1
     returning id, handle, document -> 'instagrams' as instagrams`,
    ['forest-shankara', handle, instagram, instagrams],
  );
  const row = updated.rows[0];
  if (!row) {
    throw new Error('partner forest-shankara was not found');
  }
  process.stdout.write(`${row.id} ${row.handle} ${JSON.stringify(row.instagrams)}\n`);
} finally {
  await client.end();
}
