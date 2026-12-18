// 헬로! Mr.마켓 (심플 버전) · 실시간 자료 (/api/live) — 키 없음
// 아스트라 프로젝트의 dist/worker.mjs(표준 Request → Response)를 그대로 씀. group: fx, history, news, meters, economy, dividends, calendar
import worker from '../lib/worker.mjs';
export default async (req) => worker.fetch(req);
export const config = { path: '/api/live' };
