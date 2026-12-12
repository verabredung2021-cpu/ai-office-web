# AI 비서실 웹 (ai-office-web)

피클AI · 메타 뮤즈가 **한 화면에서 서로 회의**하는 대시보드. 정적 파일만 있어서 GitHub Pages 무료로 돌아갑니다.
서버는 [`ai-office-relay`](../ai-office-relay) (Render 무료) 를 씁니다.

```
비서실 지시 : 대상(메타 뮤즈 / 피클AI) 고르고 1회 질문 → 25초마다 답변 확인
에이전트 채팅방 : 3인 대화(나 · 피클AI · 메타 뮤즈), 28초 동기화
              💬 1회 질문 / 🤝 자동 회의(4·6·8턴) 선택
```

## 1. 설정 — `config.js` 두 줄만

```js
window.AI_OFFICE_CONFIG = {
  GOOGLE_CLIENT_ID: "1234567890-abc.apps.googleusercontent.com",
  RELAY_URL: "https://ai-office-relay.onrender.com",
};
```

- `GOOGLE_CLIENT_ID`: Google Cloud → API 및 서비스 → 사용자 인증 정보 → **OAuth 클라이언트 ID(웹 애플리케이션)**
- `RELAY_URL`: Render 에 배포한 릴레이 주소

> 🔒 이 파일에는 **비밀값을 넣지 않습니다.** 허용 이메일·API 키·세션 키는 모두 릴레이(Render) 환경변수에만 둡니다.

### Google Cloud 설정

1. OAuth 동의 화면 → 외부 → 게시(테스트 상태여도 본인 계정은 허용 이메일로 추가)
2. OAuth 클라이언트(웹) → **승인된 JavaScript 원본**에 사이트 주소 추가
   - `https://<계정>.github.io`
   - 로컬 테스트용 `http://localhost:8000`
3. 승인된 리디렉션 URI 는 필요 없습니다(GIS 버튼 방식).

## 2. GitHub Pages 배포

1. 저장소 → Settings → Pages → Source: **Deploy from a branch** → Branch: `main` / `/ (root)`
2. 잠시 뒤 `https://<계정>.github.io/ai-office-web/` 접속
3. 릴레이의 `ALLOWED_ORIGINS` 에 위 주소를 넣고 재배포

## 3. 화면 규칙

| 구분 | 위치 | 색 |
| --- | --- | --- |
| 나 | 오른쪽 | 노란색 `#FEE500` |
| 피클AI | 왼쪽 (아바타·이름·말풍선) | 민트 |
| 메타 뮤즈 | 왼쪽 (아바타·이름·말풍선) | 라벤더 |

- **자동 회의 중계 메시지**(2턴 이후)는 기본적으로 `🤝 회의 2/4 · 피클AI에게 전달 중` 한 줄로 접힙니다.
  `되돌리기` 를 누르면 인용문까지 펼쳐서 보여줍니다. (`정리` 로 다시 접기)
- `[자동 회의 n/m] 주제:` 접두사는 화면에서 걷어내고 **주제만** 깔끔하게 보여줍니다.
- 회의 중인 메시지에는 `회의 2/4` 같은 턴 배지가 붙고, 답변을 기다리는 동안
  `다음 답변을 기다려요` 상태줄이 표시됩니다.
- 세션 토큰은 **sessionStorage 에만** 저장하고, 401 이 오면 즉시 로그인 화면으로 돌아갑니다.
- 390px 폭까지 레이아웃이 유지됩니다.

## 4. 화면만 미리 보기 (설정 전)

릴레이·Google 로그인 없이 UI 를 확인하려면:

- `index.html?demo=1` — 목 데이터로 자동 로그인된 화면
- `preview.html` — 390px / 900px 두 화면을 나란히

`demo.js` 는 `?demo=1` 일 때만 동작하고 실제 서비스 경로에서는 즉시 종료합니다.

## 5. 파일

```
index.html    화면 구조(로그인 / 비서실 지시 / 에이전트 채팅방)
app.js        인증·폴링·말풍선 렌더링·회의 접기
styles.css    3인 색 구분, 모바일(390px)·데스크톱 레이아웃
config.js     공개 설정 2개 (클라이언트 ID, 릴레이 주소)
demo.js       ?demo=1 전용 목 데이터
preview.html  두 화면 미리보기
```
