import { openAsBlob } from 'node:fs';
import { basename } from 'node:path';

const folderType = 'application/vnd.google-apps.folder';
const zipType = 'application/zip';
const archivePath = process.argv[2];
const name = basename(archivePath ?? '');
if (!/^air-racket-games-[a-f0-9]{40}\.zip$/.test(name)) {
  throw new Error('Expected the verified ZIP named for a full Git commit.');
}

const credential = JSON.parse(process.env.RACKET_DRIVE_OAUTH || '{}');
const { client_id, client_secret, refresh_token } = credential;
if (![client_id, client_secret, refresh_token].every(value => typeof value === 'string' && value)) {
  throw new Error('Configure the RACKET_DRIVE_OAUTH environment secret before enabling Drive archiving.');
}

async function request(label, url, options) {
  const response = await fetch(url, { ...options, signal: AbortSignal.timeout(180_000) });
  if (!response.ok) throw new Error(`${label} failed (HTTP ${response.status}).`);
  return response;
}

const tokenResponse = await request('Google OAuth refresh', 'https://oauth2.googleapis.com/token', {
  method: 'POST',
  body: new URLSearchParams({ client_id, client_secret, refresh_token, grant_type: 'refresh_token' }),
});
const { access_token: token } = await tokenResponse.json();
if (!token) throw new Error('Google OAuth returned no access token.');

const authorization = { Authorization: `Bearer ${token}` };
const jsonHeaders = { ...authorization, 'Content-Type': 'application/json' };
const driveFiles = 'https://www.googleapis.com/drive/v3/files';

async function findFile(query) {
  const params = new URLSearchParams({
    q: `trashed = false and ${query}`,
    spaces: 'drive',
    fields: 'files(id,name,size,webViewLink),nextPageToken',
  });
  const response = await request('Drive file lookup', `${driveFiles}?${params}`, { headers: authorization });
  const { files, nextPageToken } = await response.json();
  if (files.length > 1 || nextPageToken) throw new Error('Multiple Drive items match the archive query.');
  return files[0];
}

let folder = await findFile(
  `mimeType = '${folderType}' and appProperties has { key='racketGamesArchive' and value='true' }`,
);
if (!folder) {
  const response = await request('Drive archive folder creation', `${driveFiles}?fields=id,webViewLink`, {
    method: 'POST',
    headers: jsonHeaders,
    body: JSON.stringify({
      name: 'Racket Games ZIP Archive',
      mimeType: folderType,
      appProperties: { racketGamesArchive: 'true' },
    }),
  });
  folder = await response.json();
}

const archive = await openAsBlob(archivePath, { type: zipType });
const existing = await findFile(`'${folder.id}' in parents and name = '${name}'`);
if (existing) {
  if (Number(existing.size) !== archive.size) throw new Error('The existing Drive ZIP has a different size.');
  console.log(`Already archived ${name}. Drive file ID ${existing.id}`);
} else {
  const session = await request(
    'Drive upload initialization',
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,size,webViewLink',
    {
      method: 'POST',
      headers: { ...jsonHeaders, 'X-Upload-Content-Type': zipType, 'X-Upload-Content-Length': String(archive.size) },
      body: JSON.stringify({ name, mimeType: zipType, parents: [folder.id] }),
    },
  );
  const location = session.headers.get('location');
  if (!location || new URL(location).origin !== 'https://www.googleapis.com') {
    throw new Error('Google Drive returned an unexpected resumable upload URL.');
  }
  const response = await request('Drive ZIP upload', location, {
    method: 'PUT',
    headers: { 'Content-Type': zipType, 'Content-Length': String(archive.size) },
    body: archive,
  });
  const saved = await response.json();
  if (!saved.id || Number(saved.size) !== archive.size) throw new Error('The saved Drive ZIP could not be verified.');
  console.log(`Archived ${name}. Drive file ID ${saved.id}`);
}
console.log(`Drive archive folder https://drive.google.com/drive/folders/${folder.id}`);
