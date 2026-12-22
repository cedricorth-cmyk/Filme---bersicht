import { holeJson } from './http.mjs';
import { kurzId, reinerText } from './news.mjs';
import { sichereUrl } from '../../site/logik.js';

export async function holeYoutube(schluessel, reihe, jetzt, fetchImpl) {
  const url = new URL('https://www.googleapis.com/youtube/v3/search');
  const parameter = {
    part: 'snippet',
    type: 'video',
    maxResults: '4',
    order: 'relevance',
    relevanceLanguage: 'de',
    regionCode: 'DE',
    publishedAfter: new Date(jetzt - 14 * 86_400_000).toISOString(),
    q: reihe.youtubeSuche,
    key: schluessel,
  };
  for (const [k, v] of Object.entries(parameter)) url.searchParams.set(k, v);
  const { items } = await holeJson(url.href, {}, fetchImpl);
  return items.map((v) => ({
    id: v.id.videoId,
    reihe: reihe.id,
    titel: reinerText(v.snippet.title),
    text: `Video von ${reinerText(v.snippet.channelTitle)}`,
    quelle: 'YouTube',
    url: `https://www.youtube.com/watch?v=${v.id.videoId}`,
    datum: v.snippet.publishedAt,
    spoiler: /spoiler|ending|ende erklärt|abspann/i.test(v.snippet.title),
  }));
}

export async function redditToken(id, geheimnis, fetchImpl) {
  const { access_token } = await holeJson(
    'https://www.reddit.com/api/v1/access_token',
    {
      method: 'POST',
      headers: {
        Authorization: `Basic ${Buffer.from(`${id}:${geheimnis}`).toString('base64')}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: 'grant_type=client_credentials',
    },
    fetchImpl,
  );
  return access_token;
}

export async function holeReddit(token, reihe, fetchImpl) {
  const { data } = await holeJson(
    `https://oauth.reddit.com/r/${encodeURIComponent(reihe.subreddit)}/hot?limit=10`,
    { headers: { Authorization: `Bearer ${token}` } },
    fetchImpl,
  );
  return data.children
    .map((c) => c.data)
    .filter((p) => !p.stickied && !p.over_18)
    .slice(0, 5)
    .map((p) => ({
      id: kurzId(p.permalink),
      reihe: reihe.id,
      titel: reinerText(p.title),
      text: `${p.num_comments} Kommentare in r/${reihe.subreddit}`,
      quelle: 'Reddit',
      url: sichereUrl(`https://www.reddit.com${p.permalink}`),
      datum: new Date(p.created_utc * 1000).toISOString(),
      spoiler: Boolean(p.spoiler) || /spoiler/i.test(p.title),
    }));
}
