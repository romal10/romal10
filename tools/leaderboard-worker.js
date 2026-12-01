/* Worldwide records for the Sunset Arcade: a tiny Cloudflare Worker with one KV namespace (binding name BOARD).
   - POST /result  {id, game, mode, level, name, side, result, moves}   one result from one player
   - GET  /top                                                            the boards
   Results are self-reported. A win counts as "verified" only when both players of an online game report the same outcome. */
const GAMES = ['chess', 'four', 'reversi'], RESULTS = ['win', 'loss', 'draw'];
const ORIGINS = ['https://romal10.github.io', 'http://localhost:4179'];
const head = (req, extra) => { const o = req.headers.get('origin'); return Object.assign({ 'content-type': 'application/json', 'cache-control': 'no-store', 'access-control-allow-origin': ORIGINS.includes(o) ? o : ORIGINS[0], 'access-control-allow-methods': 'GET,POST,OPTIONS', 'access-control-allow-headers': 'content-type', vary: 'origin' }, extra); };
const clean = v => typeof v === 'string' ? v.replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069<>&"']/g, '').trim().slice(0, 16) : '';
const json = (req, body, status) => new Response(JSON.stringify(body), { status: status || 200, headers: head(req) });
export default {
  async fetch(req, env) {
    const url = new URL(req.url), kv = env.BOARD;
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: head(req) });
    if (url.pathname === '/top' && req.method === 'GET') {
      const out = { players: 0, games: 0 }, seen = new Set();
      for (const g of GAMES) { const b = JSON.parse(await kv.get('board:' + g) || '{}'); const rows = Object.entries(b).map(([name, r]) => ({ name, w: r.w, l: r.l, d: r.d, g: r.w + r.l + r.d, v: r.v })).sort((a, b) => b.v - a.v || b.w - a.w || a.g - b.g).slice(0, 25); out[g] = rows; rows.forEach(r => seen.add(r.name)); out.games += Object.values(b).reduce((n, r) => n + r.w + r.l + r.d, 0); }
      out.players = seen.size; return json(req, out);
    }
    if (url.pathname === '/result' && req.method === 'POST') {
      const origin = req.headers.get('origin'); if (!ORIGINS.includes(origin)) return json(req, { error: 'origin' }, 403);
      const ip = req.headers.get('cf-connecting-ip') || 'x', minute = Math.floor(Date.now() / 60000), rk = 'rl:' + ip + ':' + minute, used = +(await kv.get(rk) || 0);
      if (used >= 20) return json(req, { error: 'slow down' }, 429); await kv.put(rk, String(used + 1), { expirationTtl: 120 });
      let d; try { d = await req.json(); } catch (e) { return json(req, { error: 'json' }, 400); }
      const name = clean(d.name), id = typeof d.id === 'string' && /^[a-z0-9]{8}$/.test(d.id) ? d.id : '';
      if (!name || !id || !GAMES.includes(d.game) || !RESULTS.includes(d.result) || ![0, 1].includes(d.side) || !Number.isInteger(d.moves) || d.moves < 4 || d.moves > 1000) return json(req, { error: 'invalid' }, 400);
      const dedupe = 'g:' + id + ':' + d.side; if (await kv.get(dedupe)) return json(req, { ok: true, duplicate: true }); await kv.put(dedupe, d.result + '|' + name, { expirationTtl: 7 * 86400 });
      const other = (await kv.get('g:' + id + ':' + (1 - d.side)) || '').split('|'), verified = d.mode === 'online' && ((d.result === 'win' && other[0] === 'loss') || (d.result === 'loss' && other[0] === 'win') || (d.result === 'draw' && other[0] === 'draw'));
      const key = 'board:' + d.game, b = JSON.parse(await kv.get(key) || '{}'); const row = n => b[n] || (b[n] = { w: 0, l: 0, d: 0, v: 0 }), r = row(name);
      r[d.result === 'win' ? 'w' : d.result === 'loss' ? 'l' : 'd']++;
      if (verified && d.result === 'win') r.v++;                                  // the winner reported last
      if (verified && d.result === 'loss' && clean(other[1])) row(clean(other[1])).v++;    // the loser reported last: credit the winner
      const names = Object.keys(b); if (names.length > 500) { names.sort((x, y) => b[y].w - b[x].w).slice(400).forEach(n => delete b[n]); }
      await kv.put(key, JSON.stringify(b)); return json(req, { ok: true, verified: !!verified });
    }
    return json(req, { error: 'not found' }, 404);
  }
};
