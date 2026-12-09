// Read a public TikTok video: caption, creator, stats and the spoken words (TikTok's own auto-captions).
// ponytail: scrapes the public video page's embedded JSON. No API key, but TikTok can change the page format
// at any time; when it fails we fall back to oEmbed (caption only) and then to manual input.
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const okHost = (h: string) => /(^|\.)tiktok\.com$/i.test(h) || /(^|\.)tiktokcdn(-[a-z]+)?\.com$/i.test(h) || /(^|\.)tiktokv\.com$/i.test(h);

async function get(url: string, ms = 8000) {
  const r = await fetch(url, { headers: { 'user-agent': UA, referer: 'https://www.tiktok.com/', 'accept-language': 'en-US,en;q=0.9' }, signal: AbortSignal.timeout(ms) });
  if (!okHost(new URL(r.url).hostname)) throw new Error('Unexpected redirect'); // never follow TikTok elsewhere (no SSRF)
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r;
}

/** WebVTT -> plain text, dropping timestamps and repeated lines. */
export function vttToText(vtt: string) {
  const out: string[] = [];
  for (const raw of vtt.split(/\r?\n/)) {
    const l = raw.replace(/<[^>]+>/g, '').trim();
    if (!l || l === 'WEBVTT' || /-->/.test(l) || /^\d+$/.test(l) || /^(NOTE|Kind:|Language:)/.test(l)) continue;
    if (out[out.length - 1] !== l) out.push(l);
  }
  return out.join(' ').replace(/\s+/g, ' ').trim();
}

export type TikTokVideo = { caption: string | null; creator: string | null; transcript: string | null; transcriptLang: string | null; durationSec: number | null; stats: any; hashtags: string[]; cover: string | null; hasCaptions?: boolean };

export async function readTikTok(url: string): Promise<TikTokVideo | null> {
  // TikTok sometimes answers with a bot-check page or times out, so try the page a few times before falling back
  let best: TikTokVideo | null = null;
  const id = url.match(/\/video\/(\d{8,})/)?.[1];
  // try the clean link first, then the original (short links have no id until TikTok redirects them)
  const urls = id ? [`https://www.tiktok.com/@_/video/${id}`, url, `https://www.tiktok.com/@_/video/${id}?lang=en`] : [url, url, url];
  for (let attempt = 0; attempt < urls.length; attempt++) {
    const v = await readPage(urls[attempt]);
    if (v && (v.transcript || !v.hasCaptions)) return v; // done, or the video simply has no captions
    best = v ?? best;
  }
  return best ?? fallback(url);
}

async function readPage(url: string): Promise<TikTokVideo | null> {
  // 1) the video page itself (also resolves vm.tiktok.com short links)
  try {
    const html = await (await get(url)).text();
    const m = html.match(/<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>([\s\S]*?)<\/script>/);
    const it = m && JSON.parse(m[1])?.__DEFAULT_SCOPE__?.['webapp.video-detail']?.itemInfo?.itemStruct;
    if (!it?.id) console.warn('[tiktok] no video data in page', url, html.length);
    if (it?.id) {
      const caps: any[] = [...(it.video?.claInfo?.captionInfos ?? []), ...(it.video?.subtitleInfos ?? []).map((s: any) => ({ url: s.Url, language: s.LanguageCodeName }))].filter(c => c?.url);
      const pick = caps.find(c => /^(lit|lt)/i.test(c.language)) ?? caps.find(c => /^en/i.test(c.language)) ?? caps[0];
      let transcript: string | null = null;
      if (pick && okHost(new URL(pick.url).hostname)) for (let i = 0; i < 2 && !transcript; i++) { try { transcript = vttToText(await (await get(pick.url)).text()).slice(0, 8000) || null; } catch (e: any) { console.warn('[tiktok] captions failed', e?.message); } }
      return {
        caption: it.desc ? String(it.desc).slice(0, 2000) : null, creator: it.author?.uniqueId ? '@' + it.author.uniqueId : null, transcript, transcriptLang: transcript ? pick.language : null,
        durationSec: it.video?.duration ?? null, cover: it.video?.cover ?? null, hasCaptions: !!pick,
        stats: it.stats ? { plays: Number(it.stats.playCount) || 0, likes: Number(it.stats.diggCount) || 0, comments: Number(it.stats.commentCount) || 0, shares: Number(it.stats.shareCount) || 0 } : null,
        hashtags: (String(it.desc ?? '').match(/#[\p{L}\p{N}_]+/gu) ?? []).slice(0, 15),
      };
    }
  } catch (e: any) { console.warn('[tiktok] page fetch failed', url, e?.message); }
  return null;
}

async function fallback(url: string): Promise<TikTokVideo | null> {
  // 2) official oEmbed: caption + creator only
  try {
    const o: any = await (await get(`https://www.tiktok.com/oembed?url=${encodeURIComponent(url)}`, 5000)).json();
    if (o?.title || o?.author_name) return { caption: o.title ? String(o.title).slice(0, 2000) : null, creator: o.author_name ? '@' + String(o.author_name).replace(/^@/, '') : null, transcript: null, transcriptLang: null, durationSec: null, stats: null, hashtags: [], cover: o.thumbnail_url ?? null };
  } catch { /* give up */ }
  return null;
}
