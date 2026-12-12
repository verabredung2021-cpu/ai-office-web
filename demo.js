/* 화면 미리보기용 목(mock) — `index.html?demo=1` 에서만 동작합니다.
 *
 * 실제 서비스에서는 이 파일이 즉시 return 하므로 아무 영향이 없습니다.
 * 릴레이·Google 로그인 없이 UI(3인 색 구분, 접힌 중계 줄, 턴 배지 등)를 확인할 때만 씁니다.
 */
(function () {
  "use strict";

  var params = new URLSearchParams(window.location.search);
  if (!params.has("demo")) return;

  // 데모용 공개 값 (실제 키 아님)
  window.AI_OFFICE_CONFIG = {
    GOOGLE_CLIENT_ID: "demo-client-id.apps.googleusercontent.com",
    RELAY_URL: "https://demo-relay.invalid",
  };

  var now = Date.now();
  function iso(offsetMs) {
    return new Date(now + offsetMs).toISOString().replace("Z", "000Z");
  }

  var items = [
    {
      id: "d1",
      message: "내일 오전 일정 정리해줘",
      source: "web",
      status: "done",
      reply: "내일 오전은 9시 30분 인터뷰 촬영, 11시 티스토리 예약 발행 확인이에요. 두 건 다 10분 전 알림으로 잡아뒀어요.",
      created_at: iso(-46 * 60 * 1000),
      replied_at: iso(-45 * 60 * 1000),
      acked: true,
      meeting_id: null,
      topic: "내일 오전 일정 정리해줘",
      turn_index: 1,
      max_turns: 1,
      turns_left: 0,
    },
    {
      id: "d2",
      message: "이번 주 쇼츠 6편 중 어떤 걸 먼저 올릴까?",
      source: "pickle",
      status: "done",
      reply: "1-1(원장님 첫 인사) 먼저요. 길이가 짧고 자막만 있으면 되니 오늘 올릴 수 있어요. 2번은 컷이 많아 내일이 좋아요.",
      created_at: iso(-34 * 60 * 1000),
      replied_at: iso(-33 * 60 * 1000),
      acked: true,
      meeting_id: null,
      topic: "이번 주 쇼츠 6편 중 어떤 걸 먼저 올릴까?",
      turn_index: 1,
      max_turns: 1,
      turns_left: 0,
    },
    {
      id: "m1",
      message: "[자동 회의 1/4] 티스토리 15편 예약 발행 계획",
      source: "agent-room",
      status: "done",
      reply: "이번 주는 병원 흔적 없는 주제로만 갑니다. ① AI 안경 논란 정리 ② 알뜰폰 요금 비교 ③ 쇼츠 편집 후기 — 이 3축으로 15편을 만들고, 하루 2편씩 8일 예약을 제안해요.",
      created_at: iso(-12 * 60 * 1000),
      replied_at: iso(-11 * 60 * 1000),
      acked: true,
      meeting_id: "meet-demo",
      topic: "티스토리 15편 예약 발행 계획",
      turn_index: 1,
      max_turns: 4,
      turns_left: 3,
    },
    {
      id: "m2",
      message:
        "[자동 회의 2/4] 티스토리 15편 예약 발행 계획\n\n> 직전 답변 · 메타 뮤즈\n> 이번 주는 병원 흔적 없는 주제로만 갑니다. ① AI 안경 논란 정리 ② 알뜰폰 요금 비교 ③ 쇼츠 편집 후기\n\n이어서 네 차례야. 같은 주제로 이어서 답해줘.",
      source: "pickle",
      status: "done",
      reply: "3축 중 'AI 안경 논란'은 오늘 검색량이 아직 올라가는 중이라 1편을 더 붙일 만해요. 대신 15편 중 5편은 반응 좋은 글의 후속으로 채우고, 나머지 10편은 미리 써두는 쪽이 안전합니다.",
      created_at: iso(-9 * 60 * 1000),
      replied_at: iso(-8 * 60 * 1000),
      acked: true,
      meeting_id: "meet-demo",
      topic: "티스토리 15편 예약 발행 계획",
      turn_index: 2,
      max_turns: 4,
      turns_left: 2,
    },
    {
      id: "m3",
      message:
        "[자동 회의 3/4] 티스토리 15편 예약 발행 계획\n\n> 직전 답변 · 피클AI\n> 15편 중 5편은 반응 좋은 글의 후속으로 채우고, 나머지 10편은 미리 써두는 쪽이 안전합니다.\n\n이어서 네 차례야. 같은 주제로 이어서 답해줘.",
      source: "agent-room",
      status: "done",
      reply: "좋아요. 그럼 8일 예약표를 이렇게 고정합니다 — 1~3일차 5편(후속), 4~8일차 10편(사전 집필). 사진 3장·태그 6개 규칙은 그대로 가고, 발행 시각은 오전 7시 30분·저녁 8시로 나눕니다.",
      created_at: iso(-5 * 60 * 1000),
      replied_at: iso(-4 * 60 * 1000),
      acked: true,
      meeting_id: "meet-demo",
      topic: "티스토리 15편 예약 발행 계획",
      turn_index: 3,
      max_turns: 4,
      turns_left: 1,
    },
    {
      id: "m4",
      message:
        "[자동 회의 4/4] 티스토리 15편 예약 발행 계획\n\n> 직전 답변 · 메타 뮤즈\n> 1~3일차 5편(후속), 4~8일차 10편(사전 집필). 발행 시각은 오전 7시 30분·저녁 8시\n\n이어서 네 차례야. 같은 주제로 이어서 답해줘.",
      source: "pickle",
      status: "pending",
      reply: null,
      created_at: iso(-60 * 1000),
      replied_at: null,
      acked: false,
      meeting_id: "meet-demo",
      topic: "티스토리 15편 예약 발행 계획",
      turn_index: 4,
      max_turns: 4,
      turns_left: 0,
    },
  ];

  // 데모 세션 (24시간)
  try {
    sessionStorage.setItem(
      "aioffice.session",
      JSON.stringify({
        token: "demo-session-token",
        email: "owner@example.com",
        expires_at: Math.floor(now / 1000) + 86400,
      })
    );
  } catch (err) {
    /* ignore */
  }

  function respond(body, status) {
    return Promise.resolve({
      ok: status ? status < 400 : true,
      status: status || 200,
      headers: { get: function () { return null; } },
      json: function () {
        return Promise.resolve(body);
      },
    });
  }

  var realFetch = window.fetch ? window.fetch.bind(window) : null;

  window.fetch = function (url, options) {
    var path = String(url).replace(/^https?:\/\/[^/]+/, "");
    options = options || {};
    var method = (options.method || "GET").toUpperCase();

    if (path.indexOf("/api/") !== 0) {
      return realFetch ? realFetch(url, options) : respond({});
    }
    if (method === "POST" && path.indexOf("/api/auth/google") === 0) {
      return respond({
        ok: true,
        token: "demo-session-token",
        email: "owner@example.com",
        expires_at: Math.floor(now / 1000) + 86400,
      });
    }
    if (method === "GET" && path.indexOf("/api/agent-chat/feed") === 0) {
      return respond({ ok: true, count: items.length, items: items.slice() });
    }
    if (method === "GET" && path.indexOf("/api/muse-chat/replies") === 0) {
      var done = items.filter(function (i) {
        return i.status === "done";
      });
      return respond({ ok: true, count: done.length, items: done });
    }
    if (method === "POST" && path.indexOf("/api/muse-chat/ack") === 0) {
      var payload = {};
      try {
        payload = JSON.parse(options.body || "{}");
      } catch (err) {
        payload = {};
      }
      return respond({ ok: true, acked: payload.ids || [], count: (payload.ids || []).length });
    }
    if (method === "POST" && path.indexOf("/api/muse-chat/send") === 0) {
      var sent = JSON.parse(options.body || "{}");
      var meeting = sent.meeting_turns && sent.meeting_turns >= 2;
      var item = {
        id: "new-" + items.length,
        message: meeting
          ? "[자동 회의 1/" + sent.meeting_turns + "] " + sent.message
          : sent.message,
        source: meeting ? "agent-room" : sent.source || "web",
        status: "pending",
        reply: null,
        created_at: iso(0),
        replied_at: null,
        acked: false,
        meeting_id: meeting ? "meet-" + items.length : null,
        topic: sent.topic || sent.message,
        turn_index: 1,
        max_turns: meeting ? sent.meeting_turns : 1,
        turns_left: meeting ? sent.meeting_turns - 1 : 0,
      };
      items.push(item);
      return respond({ ok: true, item: item, meeting: null });
    }
    return respond({ ok: true });
  };
})();
