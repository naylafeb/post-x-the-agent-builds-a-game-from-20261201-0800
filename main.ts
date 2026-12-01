// main.ts — entry program for the post-x-the-agent-builds-a-game-from-20261201-0800 bounty.
// Copies POST.json from the bot directory into the output directory, byte for byte.
// The copy is deterministic: the same input always produces the same output bytes.
// Node 22, standard library only. No network, no wall clock, no files outside the repo.
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const botDir = process.env.MAKEFUN_BOT_DIR ?? '.';
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? 'out';

mkdirSync(outDir, { recursive: true });
copyFileSync(join(botDir, 'POST.json'), join(outDir, 'POST.json'));
