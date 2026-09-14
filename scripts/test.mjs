import { readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import process from 'node:process';

// Explicit paths work without shell glob expansion and exclude Playwright specs.
const directory = new URL('../tests/', import.meta.url);
const files = readdirSync(directory, { withFileTypes: true })
  .filter(entry => entry.isFile() && entry.name.endsWith('.test.js'))
  .map(entry => fileURLToPath(new URL(entry.name, directory)))
  .sort();
if (!files.length) throw new Error('No unit test files found.');
const result = spawnSync(process.execPath, ['--test', ...process.argv.slice(2), ...files], { stdio: 'inherit' });
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
