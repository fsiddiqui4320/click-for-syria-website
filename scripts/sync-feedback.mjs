import { copyFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const source = fileURLToPath(new URL('../../extension/src/shared/feedback-schema.json', import.meta.url));
const target = fileURLToPath(new URL('../feedback-schema.json', import.meta.url));
if (existsSync(source)) copyFileSync(source, target);
else if (!existsSync(target)) throw new Error('The feedback schema is missing.');
