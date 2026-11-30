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
function toggleBookmark(id) {
  let list = getBookmarks();
  if (list.includes(id)) {
    list = list.filter((x) => x !== id);
  } else {
    list.push(id);
  }
  localStorage.setItem(BOOKMARK_KEY, JSON.stringify(list));
  changeCount(id, list.includes(id) ? 1 : -1);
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
