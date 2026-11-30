// ===============================
// 여러 페이지에서 같이 쓰는 함수들
// ===============================

// 주소(URL) 뒤에 붙은 값 읽기  예) result.html?who=혼자 → getParam("who") = "혼자"
function getParam(name) {
  return new URLSearchParams(location.search).get(name);
}

// id로 포즈 하나 찾기
function findPose(id) {
  return POSES.find((p) => p.id === id);
}

// 배열 섞기 (네컷 세트 뽑을 때 사용)
function shuffle(list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// ---------- 북마크 (localStorage: 브라우저를 닫아도 남아 있음) ----------
const BOOKMARK_KEY = "chalkakBookmarks";

function getBookmarks() {
  try {
    return JSON.parse(localStorage.getItem(BOOKMARK_KEY)) || [];
  } catch (e) {
    return [];
  }
}

function isBookmarked(id) {
  return getBookmarks().includes(id);
}

// 저장되어 있으면 해제, 없으면 저장. 결과(저장됐는지)를 돌려줌
// 로그인 안 했으면 저장하지 않고 로그인 페이지로 보냄 (로그인 후 이 페이지로 돌아옴)
function toggleBookmark(id) {
  if (!isLoggedIn()) {
    alert("북마크는 로그인 후에 할 수 있어요. 로그인 페이지로 이동할게요.");
    location.href = "login.html?back=" + encodeURIComponent(location.href);
    return isBookmarked(id);
  }
  let list = getBookmarks();
  if (list.includes(id)) {
    list = list.filter((x) => x !== id);
  } else {
    list.push(id);
  }
  localStorage.setItem(BOOKMARK_KEY, JSON.stringify(list));
  changeCount(id, list.includes(id) ? 1 : -1);
  saveBookmarkToAccount(id, list.includes(id)); // 로그인했으면 계정에도 저장
  return list.includes(id);
}

// ---------- 랜덤 포즈 (sessionStorage: 바로 전에 나온 포즈는 제외) ----------
function randomPose() {
  const lastId = sessionStorage.getItem("lastPoseId");
  let candidates = POSES.filter((p) => p.id !== lastId);
  if (candidates.length === 0) candidates = POSES;

  const pick = candidates[Math.floor(Math.random() * candidates.length)];

  sessionStorage.setItem("lastPoseId", pick.id);
  return pick;
}

// ---------- 네컷 세트 추천 ----------
function makeFourCut(who, mood) {
  const same = shuffle(POSES.filter((p) => p.who === who && p.mood === mood));
  const others = shuffle(POSES.filter((p) => p.who === who && p.mood !== mood));
  return [...same, ...others].slice(0, 4);
}

// ---------- 포즈 그림 ----------
function poseImage(pose) {
  const bg = MOODS[pose.mood] ? MOODS[pose.mood].color : "#f5f5f5";
  const img = pose.photo
    ? `<img src="${pose.photo}" alt="${pose.title}" onerror="this.remove()" />`
    : "";
  return `
    <div class="pose-img" style="background:${bg}">
      <span class="emoji">${pose.emoji}</span>
      ${img}
    </div>`;
}

// 포즈 카드 (결과 / 북마크 페이지에서 사용)
function poseCard(pose) {
  const saved = isBookmarked(pose.id);
  return `
    <article class="pose-card">
      <a href="detail.html?id=${pose.id}" class="pose-card-link">
        ${poseImage(pose)}
        <span class="tags"><span>${pose.who}</span><span>${pose.mood}</span></span>
        <strong class="hand">${pose.title}</strong>
        <small>${pose.desc}</small>
      </a>
      <button type="button" class="bm-mini ${saved ? "on" : ""}" data-id="${pose.id}">
        ${saved ? "♥ 북마크 해제" : "♡ 북마크하기"}
      </button>
    </article>`;
}

// 카드 안의 작은 북마크 버튼 동작 연결
function connectMiniBookmarks(onChange) {
  document.querySelectorAll(".bm-mini").forEach((btn) => {
    btn.addEventListener("click", () => {
      const saved = toggleBookmark(btn.dataset.id);
      btn.classList.toggle("on", saved);
      btn.textContent = saved ? "♥ 북마크 해제" : "♡ 북마크하기";
      if (onChange) onChange();
    });
  });
}

// ---------- 인기 순위 (Supabase) ----------
const SUPABASE_URL = "https://ppeikkmbebsccezxsqjj.supabase.co";
const SUPABASE_KEY = "sb_publishable__JFULUyHSHR939Z-8bMFAw_fEHiIIRa";

const SB_HEADERS = {
  apikey: SUPABASE_KEY,
  Authorization: "Bearer " + SUPABASE_KEY,
  "Content-Type": "application/json",
};

// 북마크 +1 / -1 기록
async function changeCount(id, delta) {
  try {
    await fetch(SUPABASE_URL + "/rest/v1/rpc/change_count", {
      method: "POST",
      headers: SB_HEADERS,
      body: JSON.stringify({ p_id: id, p_delta: delta }),
    });
  } catch (e) {
    // 인터넷이 안 되어도 북마크 자체는 동작하게 그냥 넘어감
  }
}

// 인기 포즈 불러오기 (많이 저장된 순)
// 필터/정렬은 불러온 뒤 자바스크립트로 처리해서 주소를 단순하게 유지
async function getTopPoses(limit) {
  try {
    const res = await fetch(SUPABASE_URL + "/rest/v1/pose_stats?select=*", {
      headers: SB_HEADERS,
    });
    const rows = await res.json();
    if (!Array.isArray(rows)) {
      console.error("인기 순위 불러오기 실패:", rows);
      return [];
    }
    return rows
      .filter((r) => r.count > 0)
      .sort((a, b) => b.count - a.count)
      .slice(0, limit);
  } catch (e) {
    console.error("인기 순위 불러오기 에러:", e);
    return [];
  }
}

// ---------- 계정 북마크 (로그인했을 때만 Supabase에 저장) ----------
// 로그인하면 supabase-js가 브라우저에 로그인 정보(세션)를 저장해 둠. 그걸 꺼내 씀
const SESSION_KEY = "sb-ppeikkmbebsccezxsqjj-auth-token";

// 로그인했는지 바로 확인 (로그인 정보가 브라우저에 있으면 true)
function isLoggedIn() {
  const s = readSession();
  return !!(s && s.access_token);
}

function readSession() {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY));
  } catch (e) {
    return null;
  }
}

// 로그인 정보 가져오기 (만료됐으면 새로 받아옴). 로그인 안 했으면 null
async function getLoginSession() {
  const s = readSession();
  if (!s || !s.access_token) return null;
  const now = Math.floor(Date.now() / 1000);
  if (s.expires_at && s.expires_at - 60 > now) return s;
  // login.html에서는 supabase-js가 알아서 갱신하므로 여기선 건너뜀
  if (window.supabase) return s;
  try {
    const res = await fetch(SUPABASE_URL + "/auth/v1/token?grant_type=refresh_token", {
      method: "POST",
      headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: s.refresh_token }),
    });
    if (!res.ok) return null;
    const fresh = await res.json();
    if (!fresh.expires_at) fresh.expires_at = now + (fresh.expires_in || 3600);
    localStorage.setItem(SESSION_KEY, JSON.stringify(fresh));
    return fresh;
  } catch (e) {
    return null;
  }
}

function userHeaders(session) {
  return {
    apikey: SUPABASE_KEY,
    Authorization: "Bearer " + session.access_token,
    "Content-Type": "application/json",
  };
}

// 북마크 하나를 계정에 저장(saved=true) 또는 삭제(saved=false)
async function saveBookmarkToAccount(id, saved) {
  const session = await getLoginSession();
  if (!session) return;
  try {
    if (saved) {
      await fetch(SUPABASE_URL + "/rest/v1/bookmarks", {
        method: "POST",
        headers: { ...userHeaders(session), Prefer: "resolution=ignore-duplicates" },
        body: JSON.stringify({ pose_id: id }),
      });
    } else {
      await fetch(SUPABASE_URL + "/rest/v1/bookmarks?pose_id=eq." + id, {
        method: "DELETE",
        headers: userHeaders(session),
      });
    }
  } catch (e) {
    console.error("계정 북마크 저장 실패:", e);
  }
}

// 계정에 저장된 북마크를 이 브라우저로 가져오기
// merge=true: 로그인 직전에 이 브라우저에서 저장한 것도 계정에 올림 (로그인할 때만 사용)
// 목록이 바뀌었으면 true를 돌려줌
async function syncBookmarks(merge) {
  const session = await getLoginSession();
  if (!session) return false;
  try {
    const res = await fetch(SUPABASE_URL + "/rest/v1/bookmarks?select=pose_id", {
      headers: userHeaders(session),
    });
    const rows = await res.json();
    if (!Array.isArray(rows)) {
      console.error("계정 북마크 불러오기 실패:", rows);
      return false;
    }
    const before = getBookmarks();
    let list = rows.map((r) => r.pose_id);

    if (merge) {
      const onlyHere = before.filter((id) => !list.includes(id));
      if (onlyHere.length > 0) {
        await fetch(SUPABASE_URL + "/rest/v1/bookmarks", {
          method: "POST",
          headers: { ...userHeaders(session), Prefer: "resolution=ignore-duplicates" },
          body: JSON.stringify(onlyHere.map((id) => ({ pose_id: id }))),
        });
        list = list.concat(onlyHere);
      }
    }

    localStorage.setItem(BOOKMARK_KEY, JSON.stringify(list));
    const same = before.length === list.length && before.every((id) => list.includes(id));
    return !same;
  } catch (e) {
    console.error("계정 북마크 불러오기 에러:", e);
    return false;
  }
}

// 페이지를 열 때마다 계정 북마크를 가져오고, 바뀐 게 있으면 한 번 새로고침
document.addEventListener("DOMContentLoaded", () => {
  // 로그인 안 했으면 이 브라우저에 남아 있던 북마크는 지움
  if (!isLoggedIn()) {
    if (getBookmarks().length > 0) {
      localStorage.removeItem(BOOKMARK_KEY);
      location.reload();
    }
    return;
  }
  syncBookmarks(false).then((changed) => {
    if (changed) location.reload();
  });
});

// ---------- 메뉴에 LOGIN 링크 자동 추가 ----------
// 모든 페이지의 메뉴 맨 끝에 LOGIN을 붙임 (이미 있으면 건너뜀)
document.addEventListener("DOMContentLoaded", () => {
  const nav = document.querySelector(".site-header nav");
  if (!nav || nav.querySelector('a[href="login.html"]')) return;
  const link = document.createElement("a");
  link.href = "login.html";
  link.textContent = "LOGIN";
  nav.appendChild(link);
});
