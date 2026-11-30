/**
 * Instagram via Behold (behold.so): alternativa à API da Meta quando não há
 * app/token próprio. Um único JSON traz os vídeos E os seguidores.
 *
 *   BEHOLD_FEED_URL   https://feeds.behold.so/<id>
 *
 * O plano grátis permite 1.200 consultas por mês e PAUSA a conta ao passar
 * disso. Por isso vídeos e seguidores dividem esta consulta, feita no máximo
 * a cada 6 h (~120/mês), e uma falha só é tentada de novo depois de 1 h.
 */
import { getStore } from "@netlify/blobs";

const TTL_MS = 6 * 3600e3;
const RETRY_MS = 3600e3;
const FETCH_TIMEOUT_MS = 8000;
const USERNAME = "brasiljumbos"; // nunca exibir dados de outra conta

const memory = new Map();
let inFlight = null;

export function beholdUrl() {
  return (process.env.BEHOLD_FEED_URL || "").trim();
}

function store() {
  try {
    return getStore("behold");
  } catch {
    return null;
  }
}

async function readRecord(key) {
  try {
    const value = await store()?.get(key, { type: "json" });
    if (value) return value;
  } catch (err) {
    console.warn("[behold] leitura do cache falhou:", err.message);
  }
  return memory.get(key) || null;
}

async function writeRecord(key, value) {
  memory.set(key, value);
  try {
    await store()?.setJSON(key, value);
  } catch (err) {
    console.warn("[behold] gravação do cache falhou:", err.message);
  }
}

async function fetchFeed(url) {
  const parsed = new URL(url);
  if (parsed.protocol !== "https:" || parsed.hostname !== "feeds.behold.so") {
    throw new Error("BEHOLD_FEED_URL deve começar com https://feeds.behold.so/");
  }
  const res = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();
  if (!Array.isArray(json?.posts)) throw new Error("resposta sem lista de posts");
  if (String(json.username || "").toLowerCase() !== USERNAME) {
    throw new Error(`o feed não é da conta @${USERNAME}`);
  }
  return json;
}

async function load(url) {
  const saved = await readRecord("latest");
  const record = saved && saved.url === url ? saved : null; // trocou o feed: descarta
  const now = Date.now();
  if (record && now < record.nextFetchAt) return record;

  let next;
  try {
    next = { url, data: await fetchFeed(url), fetchedAt: now, nextFetchAt: now + TTL_MS, error: null };
  } catch (err) {
    console.warn("[behold] falha ao buscar:", err.message);
    next = {
      url,
      data: record ? record.data : null,
      fetchedAt: record ? record.fetchedAt : null,
      nextFetchAt: now + RETRY_MS,
      error: err.message,
    };
  }
  await writeRecord("latest", next);
  return next;
}

/** { data, fetchedAt, error }: data é o último JSON válido, ou null. */
export async function getBehold() {
  if (!inFlight) inFlight = load(beholdUrl()).finally(() => { inFlight = null; });
  return inFlight;
}

/** Posts do Behold no mesmo formato da Graph API, que normalize() consome. */
export function toGraphItems(data) {
  return data.posts.map((p) => ({
    id: p.id,
    caption: p.prunedCaption || p.caption,
    media_type: p.mediaType,
    media_product_type: p.isReel ? "REELS" : "FEED",
    // sizes = cópia no CDN do Behold; as URLs do próprio Instagram podem expirar
    media_url: p.sizes?.medium?.mediaUrl || p.mediaUrl,
    thumbnail_url: p.sizes?.medium?.mediaUrl || p.thumbnailUrl,
    permalink: p.permalink,
    timestamp: p.timestamp,
  }));
}
