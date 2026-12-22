const AGENT = 'FilmUebersicht/0.1';

export async function holeText(url, optionen = {}, fetchImpl = fetch) {
  const antwort = await fetchImpl(url, {
    ...optionen,
    headers: { 'User-Agent': AGENT, ...optionen.headers },
    signal: AbortSignal.timeout(20_000),
  });
  if (!antwort.ok) {
    // Ohne Query-String, damit kein API-Schlüssel in Logs oder data.json landet.
    throw new Error(`HTTP ${antwort.status} von ${new URL(url).host}`);
  }
  return antwort.text();
}

export async function holeJson(url, optionen, fetchImpl) {
  return JSON.parse(await holeText(url, optionen, fetchImpl));
}
