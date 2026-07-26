import {readFile} from 'node:fs/promises';
import {requiredEmulatorsInitialized} from './browser-evidence';

const file = process.argv[2];
if (!file) throw new Error('Usage: check-emulator-initialization.ts <log-file>');
console.log(requiredEmulatorsInitialized(await readFile(file, 'utf8')));
