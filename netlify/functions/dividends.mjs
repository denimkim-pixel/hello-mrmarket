// 헬로 미스터마켓 · 최근 12개월 배당 (/api/dividends?s=SPY,SCHD,...) — 키 없음, 나스닥 배당 기록
// 종목마다 최근 365일 안의 배당락일 배당금 합계(주당, 달러)·횟수·지급월별 금액(pays: [월, 주당 배당])을 돌려줌. CDN 12시간 캐시.
const UA = { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36', Accept: 'application/json, text/plain, */*', Origin: 'https://www.nasdaq.com', Referer: 'https://www.nasdaq.com/' };
const ETF = new Set(['SPY', 'QQQ', 'SGOV', 'SCHD', 'JEPQ', 'JEPI', 'VOO', 'VTI', 'IVV', 'TLT', 'IEF', 'SHY', 'BIL', 'GLD', 'IAU', 'DIA', 'IWM', 'VT', 'VXUS', 'XLV', 'XLF', 'XLE', 'XLI', 'XLK', 'XLY', 'XLP', 'XLU', 'XLB', 'XLRE', 'XLC', 'SPLG', 'QQQM', 'SMH', 'SOXX', 'BND', 'AGG', 'SCHG', 'VUG', 'VIG', 'DGRO', 'TQQQ', 'SOXL', 'UPRO', 'QYLD', 'XYLD', 'DIVO', 'VYM', 'HDV', 'SPYD', 'SCHY']);
const mdy = (s) => { const m = String(s || '').match(/(\d{2})\/(\d{2})\/(\d{4})/); return m ? `${m[3]}-${m[1]}-${m[2]}` : null; };
const num = (s) => { const v = parseFloat(String(s == null ? '' : s).replace(/[$,]/g, '')); return isFinite(v) ? v : null; };
async function one(sym, T0) {
  const q = encodeURIComponent(sym), since = new Date(Date.now() - 365 * 864e5).toISOString().slice(0, 10);
  for (const ac of ETF.has(sym) ? ['etf', 'stocks'] : ['stocks', 'etf']) {
    const left = 9000 - (Date.now() - T0); if (left < 800) break;
    try {
      const r = await fetch(`https://api.nasdaq.com/api/quote/${q}/dividends?assetclass=${ac}`, { headers: UA, signal: AbortSignal.timeout(Math.min(4500, left - 300)) });
      if (!r.ok) continue; const j = await r.json(); const rows = j?.data?.dividends?.rows;
      if (!Array.isArray(rows) || !rows.length) continue;
      let ttm = 0, n = 0, last = null; const pays = [];
      rows.forEach((x) => { const d = mdy(x.exOrEffDate), a = num(x.amount); if (d && a > 0) { if (!last || d > last.d) last = { d, a }; if (d >= since) { ttm += a; n++; const pd = mdy(x.paymentDate) || d; pays.push([+pd.slice(5, 7), +a.toFixed(4)]); } } });
      return { ttm: +ttm.toFixed(4), n, last, pays };
    } catch (e) { }
  }
  return null;
}
export default async (req) => {
  const url = new URL(req.url), T0 = Date.now();
  const list = (url.searchParams.get('s') || '').toUpperCase().split(',').map((x) => x.trim()).filter((x) => /^[A-Z][A-Z.\-]{0,9}$/.test(x)).slice(0, 8);
  if (!list.length) return new Response('{}', { status: 400, headers: { 'Content-Type': 'application/json' } });
  const out = {}; await Promise.all(list.map(async (s) => { out[s] = await one(s, T0); }));
  return new Response(JSON.stringify(out), { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=0, must-revalidate', 'Netlify-CDN-Cache-Control': 'public, s-maxage=43200, stale-while-revalidate=86400' } });
};
export const config = { path: '/api/dividends' };
