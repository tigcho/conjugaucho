import { readFile, writeFile, mkdir, rename, access } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { basename } from 'node:path';
import process from 'node:process';
import { audioCatalog, recordingFilename } from './audio-catalog.mjs';

const { values } = parseArgs({ options: {
  url: { type: 'string', default: 'http://127.0.0.1:3900' },
  voice: { type: 'string' }, reference: { type: 'string' }, transcript: { type: 'string' },
  model: { type: 'string', default: 'omnivoice' },
  'include-conjugations': { type: 'boolean', default: false },
  'dry-run': { type: 'boolean', default: false },
  limit: { type: 'string' },
} });
const root = new URL('../', import.meta.url);
const manifestPath = new URL('src/data/pronunciation-audio.json', root);
const output = new URL('public/audio/', root);
const catalog = audioCatalog(values['include-conjugations']);
if (values.limit && (!/^\d+$/.test(values.limit) || Number(values.limit) < 1)) throw new Error('--limit must be a positive integer.');
const entries = values.limit ? catalog.slice(0, Number(values.limit)) : catalog;
if (values['dry-run']) {
  console.log(JSON.stringify(entries, null, 2));
  process.exit(0);
}
const base = new URL(values.url);
if (!['http:', 'https:'].includes(base.protocol)) throw new Error('--url must use HTTP or HTTPS.');
const headers = process.env.VOICESTUDIO_API_KEY ? { Authorization: `Bearer ${process.env.VOICESTUDIO_API_KEY}` } : {};
async function request(path, options = {}) {
  const response = await fetch(new URL(path, base), {
    ...options, headers: { ...headers, ...options.headers }, signal: AbortSignal.timeout(30 * 60 * 1000),
  });
  if (!response.ok) throw new Error(`VoiceStudio ${path}: HTTP ${response.status}: ${(await response.text()).slice(0, 1000)}`);
  return response;
}
function requirePath(schema, path, method) {
  if (!schema.paths?.[path]?.[method]) throw new Error(`This VoiceStudio version does not expose ${method.toUpperCase()} ${path}. Check its /openapi.json.`);
}
function probe(path) {
  const result = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=codec_name:format=duration', '-of', 'json', path], { encoding: 'utf8' });
  if (result.error) throw new Error(`ffprobe is required: ${result.error.message}`);
  const info = result.status === 0 ? JSON.parse(result.stdout) : {};
  if (!info.streams?.[0]?.codec_name || !(Number(info.format?.duration) > 0)) throw new Error(`Invalid or empty generated audio: ${path}`);
  return Number(info.format.duration);
}

await request('/health');
const schema = await (await request('/openapi.json')).json();
requirePath(schema, '/v1/audio/voices', 'get');
requirePath(schema, '/v1/audio/speech', 'post');
const discovery = await (await request('/v1/audio/voices')).json();
let voice = values.voice;
if (voice && !discovery.voices?.some(v => v.voice_id === voice && v.type === 'profile')) {
  throw new Error('--voice must be a saved profile ID returned by /v1/audio/voices, not a built-in voice alias.');
}
if (!voice) {
  if (!values.reference) throw new Error('Pass --voice PROFILE_ID or --reference path/to/reference.wav. No voice was created.');
  requirePath(schema, '/profiles', 'get');
  requirePath(schema, '/profiles', 'post');
  const referenceDuration = probe(values.reference);
  if (referenceDuration > 60) throw new Error('Use a clean reference clip of at most 60 seconds. Keep the original recording intact; see the README ffmpeg example.');
  const reference = await readFile(values.reference);
  const name = `Conjugaucho español ${recordingFilename('reference', reference.toString('base64')).slice(0, 12)}`;
  const profiles = await (await request('/profiles')).json();
  const existing = profiles.find(p => p.name === name && p.kind === 'clone');
  if (existing) voice = existing.id;
  else {
    const form = new FormData();
    form.set('name', name);
    form.set('kind', 'clone');
    form.set('language', 'Spanish');
    form.set('ref_audio', new Blob([reference]), basename(values.reference));
    if (values.transcript) form.set('ref_text', (await readFile(values.transcript, 'utf8')).trim());
    const profile = await (await request('/profiles', { method: 'POST', body: form })).json();
    voice = profile.id;
    if (!profile.ref_text?.trim()) {
      throw new Error(`Voice profile ${voice} was saved, but no reference transcript is available. Add the exact transcript in VoiceStudio before rerunning with --voice ${voice}. No models were downloaded by this script.`);
    }
  }
  console.log(`Saved voice profile: ${voice}`);
}
requirePath(schema, '/profiles/{profile_id}', 'get');
const profile = await (await request(`/profiles/${encodeURIComponent(voice)}`)).json();
if (profile.kind !== 'clone') throw new Error(`Profile ${voice} is not a cloned voice. Select the clone created from your reference recording.`);
if (!profile.ref_text?.trim()) throw new Error(`Add the reference transcript to profile ${voice} in VoiceStudio before generating.`);
await mkdir(output, { recursive: true });
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
// Replacing a profile's reference must invalidate previously rendered audio.
const voiceVersion = JSON.stringify([values.model, voice, profile.ref_audio_path, profile.ref_text, profile.instruct, profile.seed]);
for (const [index, entry] of entries.entries()) {
  const filename = recordingFilename(voiceVersion, entry.text);
  const destination = fileURLToPath(new URL(filename, output));
  let cached = false;
  try { await access(destination); probe(destination); cached = true; } catch { /* Generate missing or invalid files. */ }
  if (!cached) {
    const response = await request('/v1/audio/speech', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: values.model, voice, input: entry.text, language: 'es', response_format: 'mp3' }),
    });
    const temporary = `${destination}.tmp.mp3`;
    await writeFile(temporary, Buffer.from(await response.arrayBuffer()));
    const duration = probe(temporary);
    await rename(temporary, destination);
    console.log(`[${index + 1}/${entries.length}] ${entry.id}: ${duration.toFixed(1)} s`);
  }
  manifest[entry.id] = { text: entry.text, src: `audio/${filename}`, voice, model: values.model };
  const temporaryManifest = new URL('src/data/pronunciation-audio.json.tmp', root);
  await writeFile(temporaryManifest, `${JSON.stringify(manifest, null, 2)}\n`);
  await rename(temporaryManifest, manifestPath);
}
console.log(`Ready: ${entries.length} entries. Run npm run check to rebuild the app with these recordings.`);
