# 헬로! Mr.마켓 · 사륜구동 투자 관리

성균관대 핀테크 MBA 창의적 종합설계 · 김지현(송매미)

- `site/index.html` 새 앱 (아스트라 심플 버전 + Claude 보완). 원본 프로젝트는 별도 보관
- `site/classic/` 새 앱 안에서 여는 백테스트 대시보드 (기존 앱 대시보드)
- `site/old/` 기존 앱 그대로. 같은 주소라서 이 기기에 저장된 기존 자료도 그대로 열림
- `netlify/functions/live.mjs` 새 앱 실시간 자료 (`/api/live`)
- `netlify/functions/prices.mjs`, `macro.mjs` 등 기존 앱 시세 동기화 (`/api/prices`, `/api/macro`)
- API 키 없음. 개인 보유 종목은 저장소에 넣지 않음 (새 앱은 같은 기기의 기존 앱 정비소 종목을 처음 한 번 이어받음)

교육용 시뮬레이션이며 투자 권유가 아닙니다. © 2026 김지현 (송매미). All rights reserved.
