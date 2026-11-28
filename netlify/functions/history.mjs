// 헬로 미스터마켓 · 백테스팅용 장기 시세 (/api/history?s=SCHD) — 키 없음
// 한 번에 한 종목. 미국: 나스닥 일별 종가(최대 약 10년) + 배당을 다시 넣은 총수익 가격 / 한국(6자리·KOFR): 네이버 일별 종가.
// 결과는 Netlify CDN에 12시간 캐시돼서, 같은 종목을 여러 기기에서 받아도 출처에는 한 번만 요청함.
const KR_MAP = { KOFR: '449170' };
const ETF = new Set(['SPY', 'QQQ', 'TQQQ', 'SOXL', 'SGOV', 'SCHD', 'JEPQ', 'JEPI', 'XLV', 'XLF', 'XLE', 'XLI', 'XLK', 'XLY', 'XLP', 'XLU', 'XLB', 'XLRE', 'XLC', 'VOO', 'VTI', 'IVV', 'TLT', 'IEF', 'SHY', 'BIL', 'GLD', 'IAU', 'SLV', 'DIA', 'IWM', 'VT', 'VXUS', 'EFA', 'EEM', 'SPLG', 'QQQM', 'SMH', 'SOXX', 'ARKK', 'UPRO', 'SQQQ', 'SPXL', 'BND', 'AGG', 'TMF', 'USD', 'SCHG', 'VUG', 'VIG', 'DGRO', 'COWZ', 'GLDM', 'BITO', 'IBIT']);
const UA = { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36', Accept: 'application/json, text/plain, */*', Origin: 'https://www.nasdaq.com', Referer: 'https://www.nasdaq.com/' };
const iso = (d) => d.toISOString().slice(0, 10);
const mdy = (s) => { const m = String(s || '').match(/(\d{2})\/(\d{2})\/(\d{4})/); return m ? `${m[3]}-${m[1]}-${m[2]}` : null; };
const num = (s) => { const v = parseFloat(String(s == null ? '' : s).replace(/[$,]/g, '')); return isFinite(v) ? v : null; };
async function j(url, ms) { const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(ms) }); if (!r.ok) throw new Error('http ' + r.status); return r.json(); }

const LOG = [];
async function nasdaq(sym, T0) {
  const q = encodeURIComponent(sym), from = '2010-01-01';
  for (const ac of ETF.has(sym) ? ['etf', 'stocks'] : ['stocks', 'etf']) {
    const h = await j(`https://api.nasdaq.com/api/quote/${q}/historical?assetclass=${ac}&fromdate=${from}&limit=9999`, 6500).catch((e) => { LOG.push(ac + ' hist ' + (e.message || e.name)); return null; });
    const rows = h?.data?.tradesTable?.rows; if (!rows || !rows.length) { if (Date.now() - T0 > 6000) return null; continue; }
    const px = new Map(); rows.forEach((r) => { const d = mdy(r.date), c = num(r.close); if (d && c > 0) px.set(d, c); });
    if (!px.size) continue;
    // 배당 (실패하면 가격만) — 종목에 따라 반대쪽 분류에만 배당 기록이 있어서 둘 다 시도
    let div = new Map(), adj = 'price';
    for (const ac2 of [ac, ac === 'etf' ? 'stocks' : 'etf']) {
      const left = 9000 - (Date.now() - T0); if (left < 1200) break;
      const dv = await j(`https://api.nasdaq.com/api/quote/${q}/dividends?assetclass=${ac2}`, Math.min(3500, left - 400)).catch((e) => { LOG.push('div ' + ac2 + ' ' + (e.message || e.name)); return null; });
      const dr = dv?.data?.dividends?.rows;
      if (Array.isArray(dr) && dr.length) { dr.forEach((r) => { const d = mdy(r.exOrEffDate), a = num(r.amount); if (d && a > 0) div.set(d, (div.get(d) || 0) + a); }); adj = 'div'; break; }
      LOG.push('div ' + ac2 + ' empty');
    }
    return { px, div, adj, ac };
  }
  return null;
}
async function naver(code) {
  const e = iso(new Date(Date.now() + 864e5)).replace(/-/g, '');
  const r = await fetch(`https://api.finance.naver.com/siseJson.naver?symbol=${code}&requestType=1&startTime=20100101&endTime=${e}&timeframe=day`, { headers: { 'User-Agent': UA['User-Agent'] }, signal: AbortSignal.timeout(7000) });
  const t = await r.text(), px = new Map();
  for (const x of t.matchAll(/\["(\d{8})",\s*([\d.]+),\s*([\d.]+),\s*([\d.]+),\s*([\d.]+)/g)) px.set(`${x[1].slice(0, 4)}-${x[1].slice(4, 6)}-${x[1].slice(6)}`, +x[5]);
  return px.size ? { px, div: new Map(), adj: 'price', ac: 'naver' } : null;
}

export default async (req) => {
  const url = new URL(req.url), T0 = Date.now(); LOG.length = 0;
  const sym = (url.searchParams.get('s') || '').toUpperCase().trim();
  if (!/^[A-Z0-9][A-Z0-9.\-]{0,9}$/.test(sym)) return new Response('종목 코드를 확인해 주세요', { status: 400 });
  const k = KR_MAP[sym] || sym;
  const R = await (/^\d{6}$/.test(k) ? naver(k) : nasdaq(sym, T0)).catch((e) => { LOG.push(String(e && e.message)); return null; });
  if (url.searchParams.get('debug') === '1') return new Response(JSON.stringify({ sym, ms: Date.now() - T0, log: LOG, n: R && R.px.size, first: R && [...R.px.keys()].sort()[0], divN: R && R.div.size, adj: R && R.adj, ac: R && R.ac, divs: R && [...R.div].slice(0, 5) }), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
  if (!R) return new Response('시세를 받지 못했어요: ' + sym, { status: 502, headers: { 'Cache-Control': 'no-store' } });
  // 나스닥 가격은 분할 반영인데 옛 배당은 분할 전 금액일 수 있음 → 최근 배당수익률 대비 정수배로 튀는 옛 배당은 그 배수로 나눠 보정
  if (R.div.size >= 4) {
    const pxAt = (d) => { let v = null; for (const k of [...R.px.keys()].sort()) { if (k <= d) v = R.px.get(k); else break; } return v; };
    const ds = [...R.div.keys()].sort(), ys = ds.map((d) => { const p = pxAt(d); return p ? R.div.get(d) / p : null; });
    const rec = ys.slice(-8).filter((x) => x > 0).sort((a, b) => a - b), med = rec[Math.floor(rec.length / 2)];
    if (med > 0) ds.forEach((d, i) => { const r = ys[i] / med; if (ys[i] && r >= 1.8) { R.div.set(d, R.div.get(d) / Math.round(r)); LOG.push('split-fix ' + d + ' /' + Math.round(r)); } });
  }
  // 총수익 가격: 배당락일에 배당만큼 다시 투자했다고 보고 이어 붙임 (마지막 날 = 실제 종가와 같게 맞춤)
  const dates = [...R.px.keys()].sort(), tr = new Array(dates.length);
  tr[0] = R.px.get(dates[0]);
  for (let i = 1; i < dates.length; i++) { const a = R.px.get(dates[i - 1]), b = R.px.get(dates[i]), dv = R.div.get(dates[i]) || 0; tr[i] = tr[i - 1] * (b + dv) / a; }
  const sc = R.px.get(dates[dates.length - 1]) / tr[tr.length - 1];
  const lines = ['Date,' + sym]; dates.forEach((d, i) => lines.push(d + ',' + +(tr[i] * sc).toFixed(4)));
  return new Response(lines.join('\n') + '\n', { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Cache-Control': 'public, max-age=0, must-revalidate', 'Netlify-CDN-Cache-Control': 'public, s-maxage=43200, stale-while-revalidate=86400', 'X-HMM-Adj': R.adj, 'X-HMM-From': dates[0] } });
};
export const config = { path: '/api/history' };
