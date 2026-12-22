import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { aktualisiere } from './lib/aktualisiere.mjs';

const wurzel = new URL('../', import.meta.url);
const ziel = new URL('site/data/data.json', wurzel);

const config = JSON.parse(await readFile(new URL('config.json', wurzel), 'utf8'));
const alt = await readFile(ziel, 'utf8').then(JSON.parse).catch(() => null);
const daten = await aktualisiere({ config, env: process.env, alt });

await mkdir(new URL('site/data/', wurzel), { recursive: true });
const temporaer = new URL('site/data/data.json.neu', wurzel);
await writeFile(temporaer, JSON.stringify(daten));
await rename(temporaer, ziel);

const sim = (b) => (b.simuliert ? 'Simulation' : 'echt');
console.log(
  `News: ${daten.news.filter((m) => !m.verworfen).length} (${daten.ki ? 'KI' : 'ohne KI'}), ` +
    `Filme: ${daten.filme.items.length} (${sim(daten.filme)}), Serien: ${daten.serien.items.length} (${sim(daten.serien)}), ` +
    `Fan-Talk: ${daten.fantalk.items.length} (${sim(daten.fantalk)})`,
);
console.log(daten.quellen.map((q) => `${q.ok ? 'ok ' : 'AUS'} ${q.name}`).join('\n'));
