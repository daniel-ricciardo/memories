// Cloudflare Pages Function: POST /api/playlist (LLM-generated songs → Spotify)
// Body: { answers: {...}, email?: string }

type Env = {
    HF_TOKEN?: string;
    HF_MODEL?: string; // e.g., "mistralai/Mistral-7B-Instruct-v0.2" or "google/flan-t5-large"
    SPOTIFY_CLIENT_ID: string;
    SPOTIFY_CLIENT_SECRET: string;
    SPOTIFY_REFRESH_TOKEN: string;
    SPOTIFY_USER_ID: string;
    SPOTIFY_MARKET?: string; // e.g., "IN"
};

export const onRequestPost = async ({ request, env }: { request: Request; env: Env }) => {
    const { answers = {}, email = "" } = await request.json();

    // 1) Ask the LLM for 3 songs (title + artist)
    const llm = await hfGenerateSongs(env, answers).catch(() => null);
    // llm: { mood, energy, language, songs: [{title, artist, reason?}, ...] }

    console.log("LLM songs:", llm);

    // 2) Map songs to Spotify track IDs
    const token = await spotifyAccessToken(env);
    const market = env.SPOTIFY_MARKET || "IN";
    const ids: string[] = [];
    const picked: { title: string; artist: string; id?: string }[] = [];

    console.log("Picked songs:", picked);
    if (llm?.songs?.length) {
        for (const s of llm.songs.slice(0, 10)) { // safety cap
            const id = await spotifyFindTrackByTitleArtist(token, s.title, s.artist, market);
            if (id && !ids.includes(id)) { ids.push(id); picked.push({ ...s, id }); }
            if (ids.length >= 10) break;
        }
    }

    // 3) Backfill if fewer than 5 (use vibes from LLM if present)
    while (ids.length < 10) {
        const q = backfillQuery(llm, ids.length);
        const id = await spotifyFindTrackFiltered(token, q, market);
        if (id && !ids.includes(id)) ids.push(id); else break;
    }

    // 4) Create playlist + return URL
    const title = (llm ? "LLM" : "Heuristic") + " • " + playlistTitleFromLLM(llm);
    const desc = playlistDescFromLLM(llm);
    const url = await spotifyCreatePlaylistWithTracks(token, env.SPOTIFY_USER_ID, title, desc, ids);

    const source = llm ? "llm" : "heuristic";
    return Response.json({ ok: true, playlist: url, source, from_llm: llm, chosen: picked, ids });
};

// ========== LLM ==========================

function buildChatMessages(a: any){
  const get = (k:string)=> (a[k]||"").toString();
  const system = `You are a music curator. Pick EXACTLY FIVE EXISTING songs (title + primary artist) that fit the user's answers.

Rules:
- If the user names a favorite artist in 'comfort' or elsewhere, include AT LEAST ONE ORIGINAL song by that artist if it fits.
- Prefer originals over covers/remixes/karaoke/sped-up.
- Return ONLY JSON, no markdown, strictly in this schema format:
{
  "mood": "1-3 words",
  "energy": "low|medium|high",
  "language": "hi|en|mixed",
  "songs": [
    { "title": "...", "artist": "...", "reason": "(1 short line)" },
    { "title": "...", "artist": "...", "reason": "..." },
    { "title": "...", "artist": "...", "reason": "..." }
  ]
}`;
  const user = `Answers:
- favorite vibe: ${get("vibe")}
- week: ${get("week")}
- comfort: ${get("comfort")}
- energy: ${get("energy")}
- era: ${get("era")}
- language: ${get("language")}
- notes: ${get("notes")}`;
  return [{ role: "system", content: system }, { role: "user", content: user }];
}

async function hfGenerateSongs(env: Env, answers: any) {
    if (!env.HF_TOKEN || !env.HF_MODEL) throw new Error("HF not configured");

    const messages = buildChatMessages(answers);
    const r = await fetch("https://router.huggingface.co/v1/chat/completions", {
        method: "POST",
        headers: {
            "Authorization": `Bearer ${env.HF_TOKEN}`,
            "Content-Type": "application/json",
        },
        body: JSON.stringify({
            model: env.HF_MODEL,
            messages,
            temperature: 0.2,
            max_tokens: 500,
        })
    });

    const data = await r.json();
    console.log("LLM response:", JSON.stringify(data, null, 2));

    const content = data?.choices?.[0]?.message?.content || "";
    const json = tryParseJSON(content);
    if (!json?.songs) throw new Error("LLM: invalid JSON");
    json.songs = (json.songs as any[])
        .map((s: any) => ({ title: String(s.title || "").trim(), artist: String(s.artist || "").trim(), reason: s.reason ? String(s.reason) : undefined }))
        .filter((s: any) => s.title && s.artist);
    return json;
}

// ========== Spotify ======================
async function spotifyAccessToken(env: Env) {
    const body = new URLSearchParams({ grant_type: "refresh_token", refresh_token: env.SPOTIFY_REFRESH_TOKEN });
    const res = await fetch("https://accounts.spotify.com/api/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded", Authorization: `Basic ${btoa(env.SPOTIFY_CLIENT_ID + ":" + env.SPOTIFY_CLIENT_SECRET)}` },
        body
    });
    const data = await res.json();
    if (!data.access_token) throw new Error("spotify: no access token");
    return data.access_token as string;
}

async function spotifyFindTrackByTitleArtist(token: string, title: string, artist: string, market: string) {
    const artistId = await spotifyFindArtistId(token, artist).catch(() => null);
    const queries = [
        `track:"${title}" artist:"${artist}"`,
        `"${title}" "${artist}"`,
        `track:${title} artist:${artist}`,
        `${title} ${artist}`
    ];
    for (const q of queries) {
        const id = await spotifyFindTrackFiltered(token, q, market, artist, artistId || undefined);
        if (id) return id;
    }
    return null;
}

function norm(s: string) { return s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); }

async function spotifyFindArtistId(token: string, name: string) {
    const url = new URL("https://api.spotify.com/v1/search");
    url.searchParams.set("type", "artist");
    url.searchParams.set("limit", "10");
    url.searchParams.set("q", `artist:"${name}"`);
    const res = await fetch(url.toString(), { headers: { Authorization: `Bearer ${token}` } });
    const data = await res.json();
    const items = data?.artists?.items || [];
    const exact = items.find((a: any) => norm(a.name) === norm(name));
    return exact?.id || items[0]?.id || null;
}

async function spotifyFindTrackFiltered(token: string, q: string, market: string, artistName?: string, artistId?: string) {
    const url = new URL("https://api.spotify.com/v1/search");
    url.searchParams.set("type", "track");
    url.searchParams.set("limit", "10");
    url.searchParams.set("q", q);
    url.searchParams.set("market", market);
    const res = await fetch(url.toString(), { headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) return null;
    const data = await res.json();
    const items = data?.tracks?.items || [];
    // prefer exact artist match, then same artistId, then first result
    let best = items.find((t: any) => artistName && t.artists?.some((a: any) => norm(a.name) === norm(artistName)));
    if (!best && artistId) best = items.find((t: any) => t.artists?.some((a: any) => a.id === artistId));
    return (best || items[0])?.id || null;
}

async function spotifyCreatePlaylistWithTracks(token: string, userId: string, name: string, description: string, trackIds: string[]) {
    const create = await fetch(`https://api.spotify.com/v1/users/${encodeURIComponent(userId)}/playlists`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ name, description, public: true })
    });
    const pl = await create.json();
    if (!pl?.id) throw new Error("spotify: failed to create playlist");

    if (trackIds.length) {
        const uris = trackIds.map(id => `spotify:track:${id}`);
        await fetch(`https://api.spotify.com/v1/playlists/${pl.id}/tracks`, {
            method: "POST",
            headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
            body: JSON.stringify({ uris })
        });
    }
    return pl.external_urls?.spotify || `https://open.spotify.com/playlist/${pl.id}`;
}

// ========== Titles/desc & utils ==========
function playlistTitleFromLLM(llm: any) {
    const mood = (llm?.mood || "Tiny Mix").replace(/\b\w/g, (s: string) => s.toUpperCase());
    return `Curated Mix For You • ${mood}`;
}
function playlistDescFromLLM(llm: any) {
    const bits: string[] = [];
    if (llm?.energy) bits.push(`energy: ${llm.energy}`);
    if (llm?.language) bits.push(`lang: ${llm.language}`);
    return `LLM-curated from your quiz • ${bits.join(" • ")}`;
}

function backfillQuery(llm: any, _n: number) {
    const mood = llm?.mood || "romantic";
    const energy = llm?.energy || "medium";
    const lang = llm?.language === "hi" ? "bollywood" : llm?.language === "en" ? "english" : "";
    return `${energy} ${mood} ${lang}`.trim();
}

function tryParseJSON(t: string) {
    try {
        const txt = String(t || "").trim().replace(/^```.*\n|\n```$/g, "");
        return JSON.parse(txt);
    } catch { return null; }
}
