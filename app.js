/* AI 비서실 웹 — 피클AI · 메타 뮤즈 자동 회의 대시보드
 *
 * 원칙
 *  - 비밀값 없음: 여기에는 세션 토큰만 sessionStorage 에 둔다(24시간).
 *  - 401 이 오면 세션을 지우고 로그인 화면으로 되돌린다.
 *  - 3인 구분: 나(오른쪽 노란색) / 피클AI(왼쪽 민트) / 메타 뮤즈(왼쪽 라벤더)
 */
(function () {
  "use strict";

  var CFG = window.AI_OFFICE_CONFIG || { GOOGLE_CLIENT_ID: "", RELAY_URL: "" };
  var RELAY_URL = String(CFG.RELAY_URL || "").replace(/\/+$/, "");
  var CLIENT_ID = String(CFG.GOOGLE_CLIENT_ID || "");

  var KEYS = {
    session: "aioffice.session",
    mode: "aioffice.mode",
    turns: "aioffice.turns",
    tidy: "aioffice.tidy",
    target: "aioffice.target",
    tab: "aioffice.tab",
  };
  var POLL = { desk: 25000, room: 28000 };
  var TURN_CHOICES = [4, 6, 8];
  var HELPERS = {
    4: "4턴: 기획 → 실행 → 보완 2회 · 약 10분 걸려요.",
    6: "6턴: 기획 → 실행 → 보완 4회 · 약 15분 걸려요.",
    8: "8턴: 기획 → 실행 → 보완 6회 · 약 20분 걸려요.",
  };
  var SPEAKERS = {
    pickle: { cls: "pickle", name: "피클AI", avatar: "🥒" },
    muse: { cls: "muse", name: "메타 뮤즈", avatar: "🎧" },
  };

  var state = {
    email: null,
    tab: "desk",
    target: "muse",
    mode: "once",
    turns: 4,
    tidy: true,
    feed: [],
    deskItems: [],
    lastReplyAt: null,
    timers: {},
    sending: false,
    signedIn: false,
  };

  function $(id) {
    return document.getElementById(id);
  }

  function speakerFor(source) {
    return source === "pickle" ? SPEAKERS.pickle : SPEAKERS.muse;
  }

  // ------------------------------------------------------------------ //
  // 저장소 · 세션
  // ------------------------------------------------------------------ //
  function readSession() {
    try {
      return JSON.parse(sessionStorage.getItem(KEYS.session) || "null");
    } catch (err) {
      return null;
    }
  }

  function saveSession(session) {
    try {
      sessionStorage.setItem(KEYS.session, JSON.stringify(session));
    } catch (err) {
      /* 사파리 프라이빗 모드 등 — 화면은 그대로 동작한다 */
    }
  }

  function clearSession() {
    try {
      sessionStorage.removeItem(KEYS.session);
    } catch (err) {
      /* ignore */
    }
    state.signedIn = false;
    state.feed = [];
    state.deskItems = [];
    state.lastReplyAt = null;
  }

  function prefsGet(key, fallback) {
    try {
      var raw = sessionStorage.getItem(key);
      if (raw === null) return fallback;
      return JSON.parse(raw);
    } catch (err) {
      return fallback;
    }
  }

  function prefsSet(key, value) {
    try {
      sessionStorage.setItem(key, JSON.stringify(value));
    } catch (err) {
      /* ignore */
    }
  }

  function isConfigured() {
    if (!RELAY_URL || !CLIENT_ID) return false;
    if (/your[-_]relay/i.test(RELAY_URL)) return false;
    if (/YOUR_GOOGLE_CLIENT_ID/i.test(CLIENT_ID)) return false;
    return true;
  }

  // ------------------------------------------------------------------ //
  // API
  // ------------------------------------------------------------------ //
  function ApiError(status, message) {
    this.status = status;
    this.message = message;
    this.name = "ApiError";
  }
  ApiError.prototype = Object.create(Error.prototype);

  function api(path, options) {
    options = options || {};
    var method = options.method || "GET";
    var session = readSession();
    var headers = { Accept: "application/json" };
    if (options.body) headers["Content-Type"] = "application/json";
    if (options.auth !== false && session && session.token) {
      headers.Authorization = "Bearer " + session.token;
    }

    return fetch(RELAY_URL + path, {
      method: method,
      headers: headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
      cache: "no-store",
    })
      .catch(function () {
        throw new ApiError(0, "릴레이에 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.");
      })
      .then(function (res) {
        if (res.status === 401) {
          // 로그인 요청(auth:false)의 401 은 세션 만료가 아니라 토큰 검증 실패다.
          if (options.auth === false) {
            throw new ApiError(401, "Google 로그인 검증에 실패했어요. 다시 시도해 주세요.");
          }
          handleUnauthorized();
          throw new ApiError(401, "세션이 만료됐어요. 다시 로그인해 주세요.");
        }
        if (res.status === 429) {
          var retry = res.headers.get("Retry-After") || "60";
          throw new ApiError(429, "요청이 너무 많아요. " + retry + "초 뒤에 다시 시도해 주세요.");
        }
        return res
          .json()
          .catch(function () {
            return {};
          })
          .then(function (data) {
            if (!res.ok) {
              var detail = data && data.detail;
              if (typeof detail !== "string") detail = "요청을 처리하지 못했어요. (" + res.status + ")";
              throw new ApiError(res.status, detail);
            }
            return data;
          });
      });
  }

  // ------------------------------------------------------------------ //
  // 화면 전환 · 인증
  // ------------------------------------------------------------------ //
  function showLogin(message) {
    stopTimers();
    state.signedIn = false;
    $("app-view").hidden = true;
    $("login-view").hidden = false;
    $("who").textContent = "";
    if (message) setLoginError(message);
    else setLoginError("");
  }

  function setLoginError(message) {
    var box = $("login-error");
    if (!message) {
      box.hidden = true;
      box.textContent = "";
      return;
    }
    box.hidden = false;
    box.textContent = message;
  }

  function showApp() {
    state.signedIn = true;
    $("login-view").hidden = true;
    $("app-view").hidden = false;
    $("who").textContent = state.email ? state.email + " · 24시간 세션" : "";
    setLoginError("");
  }

  function handleUnauthorized() {
    clearSession();
    showLogin("세션이 만료됐어요. 다시 로그인해 주세요.");
  }

  function toast(message) {
    var box = $("toast");
    if (!box) return;
    box.textContent = message;
    box.hidden = false;
    clearTimeout(toast._timer);
    toast._timer = setTimeout(function () {
      box.hidden = true;
    }, 3200);
  }

  function loadGis() {
    return new Promise(function (resolve, reject) {
      if (window.google && window.google.accounts && window.google.accounts.id) {
        resolve();
        return;
      }
      var script = document.createElement("script");
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.defer = true;
      script.onload = function () {
        resolve();
      };
      script.onerror = function () {
        reject(new Error("Google 로그인 스크립트를 불러오지 못했습니다."));
      };
      document.head.appendChild(script);
    });
  }

  function initGoogle() {
    return loadGis().then(function () {
      window.google.accounts.id.initialize({
        client_id: CLIENT_ID,
        callback: onCredential,
        auto_select: true,
        cancel_on_tap_outside: true,
      });
      window.google.accounts.id.renderButton($("gsi-button"), {
        theme: "filled_black",
        size: "large",
        shape: "pill",
        text: "signin_with",
        locale: "ko",
        width: 260,
      });
    });
  }

  function onCredential(response) {
    if (!response || !response.credential) {
      setLoginError("Google 로그인 응답을 받지 못했어요.");
      return Promise.resolve();
    }
    return api("/api/auth/google", {
      method: "POST",
      auth: false,
      body: { credential: response.credential },
    })
      .then(function (data) {
        saveSession({ token: data.token, email: data.email, expires_at: data.expires_at });
        state.email = data.email;
        showApp();
        setTab(state.tab || "desk");
      })
      .catch(function (err) {
        setLoginError(err.message || "로그인에 실패했어요.");
      });
  }

  function verifyExistingSession() {
    var session = readSession();
    if (!session || !session.token) return Promise.resolve(false);
    if (session.expires_at && session.expires_at * 1000 <= Date.now()) {
      clearSession();
      return Promise.resolve(false);
    }
    return api("/api/muse-chat/replies?limit=1")
      .then(function () {
        state.email = session.email;
        return true;
      })
      .catch(function (err) {
        if (err.status === 0) {
          // 네트워크만 잠깐 끊긴 경우: 세션은 살려두고 앱을 보여준다.
          state.email = session.email;
          return true;
        }
        return false;
      });
  }

  // ------------------------------------------------------------------ //
  // 탭
  // ------------------------------------------------------------------ //
  function setTab(tab) {
    state.tab = tab === "room" ? "room" : "desk";
    prefsSet(KEYS.tab, state.tab);

    Array.prototype.forEach.call(document.querySelectorAll(".tab"), function (btn) {
      var on = btn.dataset.tab === state.tab;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-selected", on ? "true" : "false");
    });
    $("tab-desk").hidden = state.tab !== "desk";
    $("tab-room").hidden = state.tab !== "room";

    stopTimers();
    if (state.tab === "desk") {
      loadDesk(true).catch(reportError);
      state.timers.desk = setInterval(function () {
        loadDesk(false).catch(reportError);
      }, POLL.desk);
    } else {
      loadFeed(true).catch(reportError);
      state.timers.room = setInterval(function () {
        loadFeed(false).catch(reportError);
      }, POLL.room);
    }
  }

  function stopTimers() {
    Object.keys(state.timers).forEach(function (key) {
      clearInterval(state.timers[key]);
    });
    state.timers = {};
  }

  function reportError(err) {
    if (!err) return;
    if (err.status === 401) return; // 이미 로그인 화면으로 돌아갔다
    toast(err.message || "문제가 생겼어요.");
  }

  // ------------------------------------------------------------------ //
  // 자동 회의 본문 파싱
  // ------------------------------------------------------------------ //
  function parseMeeting(message) {
    var raw = String(message == null ? "" : message);
    var match = /^\[자동 회의 (\d+)\/(\d+)\]\s*([\s\S]*)$/.exec(raw);
    if (!match) {
      return { isMeeting: false, turn: 0, max: 0, topic: raw, quote: "", text: raw };
    }
    var turn = Number(match[1]);
    var max = Number(match[2]);
    var rest = match[3];
    var marker = "\n\n> 직전 답변";
    var idx = rest.indexOf(marker);
    var topic = (idx >= 0 ? rest.slice(0, idx) : rest).trim();
    var quote = "";
    if (idx >= 0) {
      quote = rest.slice(idx + 2);
      quote = quote.replace(/^> 직전 답변[^\n]*\n?/, "");
      quote = quote.replace(/\n\n이어서 네 차례야\.[\s\S]*$/, "");
      quote = quote
        .split("\n")
        .map(function (line) {
          return line.replace(/^>\s?/, "");
        })
        .join("\n")
        .trim();
    }
    return { isMeeting: true, turn: turn, max: max, topic: topic, quote: quote, text: topic };
  }

  function formatTime(iso) {
    if (!iso) return "";
    var date = new Date(iso);
    if (isNaN(date.getTime())) return "";
    return String(date.getHours()).padStart(2, "0") + ":" + String(date.getMinutes()).padStart(2, "0");
  }

  // ------------------------------------------------------------------ //
  // 공통 DOM 조립
  // ------------------------------------------------------------------ //
  function node(tag, className, text) {
    var element = document.createElement(tag);
    if (className) element.className = className;
    if (text != null) element.textContent = text;
    return element;
  }

  function avatarNode(speaker) {
    var avatar = node("div", "avatar", speaker.avatar);
    avatar.setAttribute("aria-hidden", "true");
    return avatar;
  }

  function waitingNode(label) {
    var wrap = node("div", "status");
    wrap.appendChild(node("span", null, label || "다음 답변을 기다려요"));
    var dots = node("span", "dots");
    dots.appendChild(node("i"));
    dots.appendChild(node("i"));
    dots.appendChild(node("i"));
    wrap.appendChild(dots);
    return wrap;
  }

  function emptyNode(lines) {
    var box = node("div", "empty");
    box.textContent = lines;
    return box;
  }

  // ------------------------------------------------------------------ //
  // 에이전트 채팅방
  // ------------------------------------------------------------------ //
  function userBubble(item, meeting) {
    var msg = node("div", "msg me");
    var body = node("div", "msg-body");
    body.appendChild(node("p", "name", "나"));

    var bubble = node("div", "bubble");
    var text = node("span", null, meeting.isMeeting ? meeting.topic : item.message);
    bubble.appendChild(text);
    if (meeting.isMeeting) {
      bubble.appendChild(node("span", "badge", "회의 " + meeting.turn + "/" + meeting.max));
    }
    body.appendChild(bubble);

    var meta = node("div", "meta", "→ " + speakerFor(item.source).name + " · " + formatTime(item.created_at));
    body.appendChild(meta);

    if (item.status === "pending") {
      body.appendChild(waitingNode(item.turn_index >= 2 ? "다음 답변을 기다려요" : "답변을 기다려요"));
    }
    msg.appendChild(body);
    return msg;
  }

  function aiBubble(item) {
    var speaker = speakerFor(item.source);
    var msg = node("div", "msg " + speaker.cls);
    msg.appendChild(avatarNode(speaker));

    var body = node("div", "msg-body");
    body.appendChild(node("p", "name", speaker.name));

    var bubble = node("div", "bubble");
    bubble.appendChild(node("span", null, item.reply || ""));
    if (item.meeting_id) {
      bubble.appendChild(node("span", "badge", (item.turn_index || 1) + "/" + (item.max_turns || 1)));
    }
    body.appendChild(bubble);
    body.appendChild(node("div", "meta", formatTime(item.replied_at)));

    msg.appendChild(body);
    return msg;
  }

  function relayPill(item, meeting) {
    var speaker = speakerFor(item.source);
    var wrap = node("div", "relay");
    var done = item.status === "done";
    var label =
      "🤝 회의 " +
      meeting.turn +
      "/" +
      meeting.max +
      " · " +
      speaker.name +
      (done ? " 답변 도착" : "에게 전달 중");
    wrap.appendChild(node("span", "relay-pill", label));
    return wrap;
  }

  function relayWaiting() {
    var wrap = node("div", "relay relay-wait");
    wrap.appendChild(waitingNode("다음 답변을 기다려요"));
    return wrap;
  }

  function relayCard(item, meeting) {
    var wrap = node("div", "relay");
    var card = node("div", "relay-card");
    var title = node("div", "relay-title");
    title.appendChild(node("span", null, "🤝 회의 " + meeting.turn + "/" + meeting.max + " · 중계 메시지"));
    title.appendChild(node("span", null, speakerFor(item.source).name + "에게"));
    card.appendChild(title);
    card.appendChild(node("div", "relay-topic", meeting.topic));
    if (meeting.quote) {
      var quote = node("blockquote");
      quote.textContent = meeting.quote;
      card.appendChild(quote);
    }
    wrap.appendChild(card);
    return wrap;
  }

  function renderRoom() {
    var chat = $("chat");
    if (!state.feed.length) {
      chat.replaceChildren(
        emptyNode("아직 대화가 없어요.\n아래에서 1회 질문이나 자동 회의를 시작해 보세요.")
      );
      return;
    }
    var frag = document.createDocumentFragment();
    state.feed.forEach(function (item) {
      var meeting = parseMeeting(item.message);
      if (item.meeting_id && (item.turn_index || 1) >= 2) {
        frag.appendChild(state.tidy ? relayPill(item, meeting) : relayCard(item, meeting));
        if (item.status === "pending") frag.appendChild(relayWaiting());
      } else {
        frag.appendChild(userBubble(item, meeting));
      }
      if (item.reply) frag.appendChild(aiBubble(item));
    });
    chat.replaceChildren(frag);
  }

  function scrollChat() {
    var chat = $("chat");
    chat.scrollTop = chat.scrollHeight;
  }

  function loadFeed(scroll) {
    return api("/api/agent-chat/feed?limit=100").then(function (data) {
      var chat = $("chat");
      var nearBottom = chat.scrollHeight - chat.scrollTop - chat.clientHeight < 120;
      state.feed = data.items || [];
      renderRoom();
      if (scroll || nearBottom) scrollChat();
      ackDisplayed(state.feed.filter(function (i) {
        return i.status === "done" && !i.acked && i.reply;
      }).map(function (i) {
        return i.id;
      }));
      updateRoomBadge();
    });
  }

  function updateRoomBadge() {
    var pending = state.feed.filter(function (i) {
      return i.status === "pending";
    }).length;
    var badge = $("room-badge");
    if (!badge) return;
    badge.hidden = pending === 0;
    badge.textContent = pending > 9 ? "9+" : String(pending);
  }

  function ackDisplayed(ids) {
    if (!ids || !ids.length) return;
    var pendingSet = ids.filter(function (id) {
      return id;
    });
    if (!pendingSet.length) return;
    api("/api/muse-chat/ack", { method: "POST", body: { ids: pendingSet } })
      .then(function (data) {
        var acked = (data && data.acked) || [];
        state.feed.forEach(function (item) {
          if (acked.indexOf(item.id) !== -1) item.acked = true;
        });
        state.deskItems.forEach(function (item) {
          if (acked.indexOf(item.id) !== -1) item.acked = true;
        });
      })
      .catch(function () {
        /* ack 실패는 무시: 다음 폴링에서 다시 시도 */
      });
  }

  // ------------------------------------------------------------------ //
  // 비서실 지시
  // ------------------------------------------------------------------ //
  function isDeskItem(item) {
    return !item.meeting_id && (item.source === "web" || item.source === "pickle");
  }

  function renderDesk() {
    var log = $("desk-log");
    if (!state.deskItems.length) {
      log.replaceChildren(
        emptyNode("아직 지시가 없어요.\n대상을 고르고 1회 질문을 보내면 답이 여기에 쌓입니다.")
      );
      return;
    }
    var frag = document.createDocumentFragment();
    state.deskItems.forEach(function (item) {
      var speaker = speakerFor(item.source);
      var card = node("div", "desk-card");

      var top = node("div", "desk-top");
      top.appendChild(node("span", "desk-target", speaker.name));
      top.appendChild(node("span", null, formatTime(item.created_at)));
      card.appendChild(top);

      card.appendChild(node("div", "desk-q", item.message));

      if (item.reply) {
        var answer = node("div", "desk-a " + speaker.cls, item.reply);
        card.appendChild(answer);
      } else {
        var waiting = node("div", "desk-a waiting", "답변을 기다리는 중이에요");
        var dots = node("span", "status");
        dots.appendChild(node("span", null, " · 다음 답변을 기다려요"));
        waiting.appendChild(dots);
        card.appendChild(waiting);
      }
      frag.appendChild(card);
    });
    log.replaceChildren(frag);
  }

  function mergeReplies(items) {
    items.forEach(function (incoming) {
      var found = null;
      state.deskItems.forEach(function (item) {
        if (item.id === incoming.id) found = item;
      });
      if (found) {
        found.status = incoming.status;
        found.reply = incoming.reply;
        found.replied_at = incoming.replied_at;
        found.acked = incoming.acked;
      } else if (isDeskItem(incoming)) {
        state.deskItems.push(incoming);
      }
    });
  }

  function loadDesk(full) {
    if (full || !state.deskItems.length) {
      return api("/api/agent-chat/feed?limit=100").then(function (data) {
        state.feed = data.items || [];
        state.deskItems = state.feed.filter(isDeskItem).slice(-30);
        state.lastReplyAt = latestReplyAt(state.deskItems);
        renderDesk();
        ackDisplayed(
          state.deskItems
            .filter(function (i) {
              return i.status === "done" && !i.acked && i.reply;
            })
            .map(function (i) {
              return i.id;
            })
        );
        updateRoomBadgeFromDesk();
      });
    }

    // 25초 폴링은 새 답변만 싸게 확인한다
    var path = "/api/muse-chat/replies?limit=30";
    if (state.lastReplyAt) path += "&since=" + encodeURIComponent(state.lastReplyAt);
    return api(path).then(function (data) {
      var items = data.items || [];
      if (!items.length) return;
      mergeReplies(items);
      state.lastReplyAt = latestReplyAt(state.deskItems) || state.lastReplyAt;
      renderDesk();
      ackDisplayed(
        items
          .filter(function (i) {
            return !i.acked;
          })
          .map(function (i) {
            return i.id;
          })
      );
    });
  }

  function latestReplyAt(items) {
    var latest = null;
    items.forEach(function (item) {
      if (item.replied_at && (!latest || item.replied_at > latest)) latest = item.replied_at;
    });
    return latest;
  }

  function updateRoomBadgeFromDesk() {
    updateRoomBadge();
  }

  // ------------------------------------------------------------------ //
  // 보내기
  // ------------------------------------------------------------------ //
  function setSending(flag) {
    state.sending = flag;
    Array.prototype.forEach.call(document.querySelectorAll(".send-btn"), function (btn) {
      btn.disabled = flag;
    });
  }

  function autoGrow(textarea) {
    textarea.style.height = "auto";
    textarea.style.height = Math.min(textarea.scrollHeight, 120) + "px";
  }

  function sendDesk(event) {
    if (event) event.preventDefault();
    var input = $("desk-input");
    var text = input.value.trim();
    if (!text || state.sending) return;

    setSending(true);
    api("/api/muse-chat/send", {
      method: "POST",
      body: { message: text, source: state.target === "pickle" ? "pickle" : "web", meeting_turns: 1 },
    })
      .then(function () {
        input.value = "";
        autoGrow(input);
        return loadDesk(true);
      })
      .then(function () {
        toast(speakerFor(state.target === "pickle" ? "pickle" : "web").name + "에게 전달했어요");
      })
      .catch(reportError)
      .then(function () {
        setSending(false);
      });
  }

  function sendRoom(event) {
    if (event) event.preventDefault();
    var input = $("room-input");
    var text = input.value.trim();
    if (!text || state.sending) return;

    var body = { message: text, source: "web" };
    if (state.mode === "meeting") {
      body.meeting_turns = state.turns;
      body.topic = text.slice(0, 60);
    } else {
      body.meeting_turns = 1;
    }

    setSending(true);
    api("/api/muse-chat/send", { method: "POST", body: body })
      .then(function () {
        input.value = "";
        autoGrow(input);
        return loadFeed(true);
      })
      .then(function () {
        if (state.mode === "meeting") {
          toast("자동 회의 " + state.turns + "턴을 시작했어요 · 메타 뮤즈부터 답합니다");
        }
      })
      .catch(reportError)
      .then(function () {
        setSending(false);
      });
  }

  // ------------------------------------------------------------------ //
  // 설정 UI
  // ------------------------------------------------------------------ //
  function applyMode(mode) {
    state.mode = mode === "meeting" ? "meeting" : "once";
    prefsSet(KEYS.mode, state.mode);
    Array.prototype.forEach.call(document.querySelectorAll(".seg"), function (btn) {
      var on = btn.dataset.mode === state.mode;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });
    $("turn-row").hidden = state.mode !== "meeting";
    updateHelper();
  }

  function applyTurns(turns) {
    var value = TURN_CHOICES.indexOf(Number(turns)) !== -1 ? Number(turns) : 4;
    state.turns = value;
    prefsSet(KEYS.turns, value);
    Array.prototype.forEach.call(document.querySelectorAll(".pill"), function (btn) {
      var on = Number(btn.dataset.turns) === value;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });
    updateHelper();
  }

  function applyTarget(target) {
    state.target = target === "pickle" ? "pickle" : "muse";
    prefsSet(KEYS.target, state.target);
    Array.prototype.forEach.call(document.querySelectorAll(".target"), function (btn) {
      var on = btn.dataset.target === state.target;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  function applyTidy(tidy) {
    state.tidy = !!tidy;
    prefsSet(KEYS.tidy, state.tidy);
    $("tidy-btn").setAttribute("aria-pressed", state.tidy ? "true" : "false");
    $("restore-btn").setAttribute("aria-pressed", state.tidy ? "false" : "true");
  }

  function updateHelper() {
    var helper = $("helper-text");
    if (!helper) return;
    if (state.mode === "meeting") {
      helper.textContent = HELPERS[state.turns] || HELPERS[4];
    } else {
      helper.textContent = "1회 질문: 대상이 한 번만 답해요.";
    }
  }

  // ------------------------------------------------------------------ //
  // 이벤트 연결
  // ------------------------------------------------------------------ //
  function bindUi() {
    $("desk-form").addEventListener("submit", sendDesk);
    $("room-form").addEventListener("submit", sendRoom);

    Array.prototype.forEach.call(document.querySelectorAll(".tab"), function (btn) {
      btn.addEventListener("click", function () {
        setTab(btn.dataset.tab);
      });
    });

    Array.prototype.forEach.call(document.querySelectorAll(".target"), function (btn) {
      btn.addEventListener("click", function () {
        applyTarget(btn.dataset.target);
      });
    });

    Array.prototype.forEach.call(document.querySelectorAll(".seg"), function (btn) {
      btn.addEventListener("click", function () {
        applyMode(btn.dataset.mode);
        var input = $("room-input");
        if (input) input.focus();
      });
    });

    Array.prototype.forEach.call(document.querySelectorAll(".pill"), function (btn) {
      btn.addEventListener("click", function () {
        applyTurns(btn.dataset.turns);
      });
    });

    $("tidy-btn").addEventListener("click", function () {
      applyTidy(true);
      renderRoom();
      scrollChat();
    });

    $("restore-btn").addEventListener("click", function () {
      applyTidy(false);
      renderRoom();
      scrollChat();
    });

    ["desk-input", "room-input"].forEach(function (id) {
      var input = $(id);
      input.addEventListener("input", function () {
        autoGrow(input);
      });
      input.addEventListener("keydown", function (event) {
        if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
          event.preventDefault();
          input.closest("form").requestSubmit();
        }
      });
    });

    $("signout").addEventListener("click", function () {
      clearSession();
      try {
        if (window.google && window.google.accounts && window.google.accounts.id) {
          window.google.accounts.id.disableAutoSelect();
        }
      } catch (err) {
        /* ignore */
      }
      showLogin("로그아웃했어요.");
    });

    document.addEventListener("visibilitychange", function () {
      if (!state.signedIn) return;
      if (document.hidden) {
        stopTimers();
      } else {
        setTab(state.tab);
      }
    });
  }

  // ------------------------------------------------------------------ //
  // 시작
  // ------------------------------------------------------------------ //
  function init() {
    bindUi();

    state.tab = prefsGet(KEYS.tab, "desk") === "room" ? "room" : "desk";
    applyTarget(prefsGet(KEYS.target, "muse"));
    applyMode(prefsGet(KEYS.mode, "once"));
    applyTurns(prefsGet(KEYS.turns, 4));
    applyTidy(prefsGet(KEYS.tidy, true));

    if (!isConfigured()) {
      showLogin();
      $("setup-notice").hidden = false;
      return;
    }

    showLogin();
    initGoogle().catch(function (err) {
      setLoginError(err.message);
    });

    verifyExistingSession().then(function (ok) {
      if (ok) {
        showApp();
        setTab(state.tab);
      }
    });
  }

  // E2E/디버그용: GIS 콜백을 직접 호출할 수 있게 열어 둔다(토큰은 항상 릴레이가 검증).
  window.__aiOfficeAuth = { handleCredential: onCredential, state: state };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
