/* ───────── CK작업실 관리자 ─────────
   - 수정하면 브라우저에 초안으로 자동 보관돼요 (사이트에서 바로 미리보기 가능).
   - [파일로 저장]을 누르면 js/data.js 가 새로 만들어져요.
     · Chrome/Edge + [폴더 연결]: CK작업실 폴더에 바로 저장
     · 그 외: data.js 파일이 내려받아지니 js 폴더에 덮어쓰기
*/
const DRAFT_KEY = "ck-data-draft";
const clone = o => JSON.parse(JSON.stringify(o));
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s = "") => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// 브라우저가 저장소를 막아도 멈추지 않도록
const store = {
  get: k => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); return true; } catch { return false; } },
  del: k => { try { localStorage.removeItem(k); } catch {} },
};
const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

let data;
try { data = JSON.parse(store.get(DRAFT_KEY)) || clone(window.CK_DATA); }
catch { data = clone(window.CK_DATA); }
let dirty = !!store.get(DRAFT_KEY);
let dirHandle = null;
let tab = "works";
let workFilter = "all";

/* ───────── 저장 상태 ───────── */
function commit() {
  store.set(DRAFT_KEY, JSON.stringify(data));
  dirty = true;
  updateState();
}
function updateState() {
  const el = $("#saveState");
  el.textContent = dirty ? "● 파일에 저장 안 된 수정 있음" : "✓ 파일과 같아요";
  el.classList.toggle("dirty", dirty);
  $("#btnFolder").textContent = dirHandle ? `📁 ${dirHandle.name} 연결됨` : "📁 폴더 연결";
  $("#btnFolder").classList.toggle("connected", !!dirHandle);
}
function toast(msg, ms = 3200) {
  const t = $("#toast");
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toast.t);
  toast.t = setTimeout(() => (t.hidden = true), ms);
}

const serialize = () =>
  "/* CK작업실 데이터 — 관리자 페이지(admin.html)에서 수정하고 저장하면 이 파일이 새로 만들어집니다. */\n" +
  "window.CK_DATA = " + JSON.stringify(data, null, 2) + ";\n";

async function connectFolder() {
  if (!window.showDirectoryPicker) {
    alert("이 브라우저는 폴더에 바로 저장하는 기능을 지원하지 않아요.\nChrome이나 Edge에서 열면 사용할 수 있어요.\n\n지금은 [파일로 저장]을 누르면 data.js가 내려받아지니, CK작업실/js 폴더에 덮어써 주세요.");
    return false;
  }
  try {
    const h = await window.showDirectoryPicker({ mode: "readwrite" });
    const js = await h.getDirectoryHandle("js").catch(() => null);
    const ok = js && (await js.getFileHandle("data.js").catch(() => null));
    if (!ok) { alert("CK작업실 폴더(index.html과 js 폴더가 들어 있는 폴더)를 선택해 주세요."); return false; }
    dirHandle = h;
    updateState();
    toast("폴더를 연결했어요. 이제 [파일로 저장]하면 바로 반영돼요.");
    return true;
  } catch (e) {
    if (e.name !== "AbortError") alert("폴더를 연결하지 못했어요: " + e.message);
    return false;
  }
}

async function writeFile(dir, name, contents) {
  const fh = await dir.getFileHandle(name, { create: true });
  const w = await fh.createWritable();
  await w.write(contents);
  await w.close();
}

function download(name, text) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "text/javascript" }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

async function saveFile() {
  if (!dirHandle && window.showDirectoryPicker) {
    const go = confirm("CK작업실 폴더를 연결하면 data.js에 바로 저장돼요.\n폴더를 연결할까요?\n\n(취소를 누르면 data.js 파일을 내려받아요)");
    if (go) await connectFolder();
  }
  if (dirHandle) {
    try {
      await writeFile(await dirHandle.getDirectoryHandle("js"), "data.js", serialize());
      store.del(DRAFT_KEY);
      dirty = false;
      updateState();
      toast("저장했어요! 사이트를 새로고침하면 반영돼요.");
      return;
    } catch (e) {
      alert("저장하지 못했어요: " + e.message + "\n대신 파일을 내려받을게요.");
    }
  }
  download("data.js", serialize());
  toast("data.js를 내려받았어요. CK작업실/js 폴더의 data.js에 덮어써 주세요.", 6000);
}

/* ───────── 필드 정의 ───────── */
const genreOptions = () => data.genres.map(g => [g.id, g.name]);
const workOptions = () => [["", "연결 안 함"], ...data.works.map(w => [w.id, w.title])];

const SCHEMAS = {
  works: {
    label: "작품",
    blank: () => ({ id: uid("w"), genre: workFilter !== "all" ? workFilter : data.genres[0]?.id || "", featured: false, title: "", year: "", runtime: "", team: "", roles: [], gear: "", desc: "", yt: "", image: "", link: "", award: "", contest: "", series: "", linkLabel: "", link2: "", link2Label: "", vertical: false, gallery: [], body: "" }),
    fields: [
      { k: "genre", label: "상영관 (장르)", type: "select", options: genreOptions },
      { k: "title", label: "제목", type: "text", req: true },
      { k: "series", label: "부제 (포스터 아래 회색 글씨)", type: "text", ph: "KBS1 동행 제562회", hint: "비워두면 \"장르 · 시기\"가 나와요. 공모전 이름이 있으면 그게 먼저 나와요." },
      { k: "yt", label: "유튜브 링크", type: "youtube", hint: "유튜브 주소를 붙여넣으면 영상 ID만 저장돼요. 사진 작품이면 비워두세요." },
      { k: "image", label: "포스터 이미지", type: "image", hint: "비워두면 유튜브 썸네일이 포스터가 돼요 (폴더가 연결돼 있으면 썸네일을 images/thumbs에 자동 저장). 사진 작품은 꼭 넣어주세요." },
      { k: "featured", label: "대표작으로 표시 (상영관 맨 앞에 나와요)", type: "check" },
      { k: "year", label: "제작 연도 / 시기", type: "text", half: true, ph: "2025" },
      { k: "runtime", label: "러닝타임", type: "text", half: true, ph: "15분" },
      { k: "team", label: "참여 인원", type: "text", half: true, ph: "5명" },
      { k: "gear", label: "장비", type: "text", half: true, ph: "Sony A7M3" },
      { k: "roles", label: "맡은 역할", type: "list", hint: "쉼표(,)로 구분해요 — 예: 촬영, 편집, 색보정" },
      { k: "desc", label: "작품 소개", type: "textarea" },
      { k: "link", label: "원본 링크 (드라이브·블로그 등)", type: "text", ph: "https://" },
      { k: "linkLabel", label: "원본 링크 버튼 이름", type: "text", half: true, ph: "KBS 다시보기" },
      { k: "link2", label: "추가 링크", type: "text", half: true, ph: "https://" },
      { k: "link2Label", label: "추가 링크 버튼 이름", type: "text", ph: "방송 소개글" },
      { k: "contest", label: "공모전 이름", type: "text", half: true, ph: "제19회 시흥사진전국공모전", hint: "공모전 작품일 때만" },
      { k: "award", label: "수상 결과", type: "text", half: true, ph: "입상 / 참가", hint: "적으면 🏅 표시가 붙어요" },
      { k: "vertical", label: "세로 영상 (쇼츠·릴스)", type: "check" },
      { k: "gallery", label: "추가 사진 (상세 화면 아래)", type: "list", ph: "images/works/사진1.jpg, images/works/사진2.jpg", hint: "쉼표로 구분해요. 상세 화면 \"현장 스틸\"에 나와요." },
      { k: "body", label: "상세 정보", type: "textarea", tall: true, hint: "상세 화면에만 나와요. 항목 | 내용 (표) · ## 제목 · - 목록" },
    ],
  },
  genres: {
    label: "상영관",
    blank: () => ({ id: uid("g"), name: "", code: "", desc: "" }),
    fields: [
      { k: "name", label: "장르 이름", type: "text", req: true, ph: "뮤직비디오" },
      { k: "code", label: "청구기호 코드", type: "text", ph: "MV", hint: "작품 번호 앞에 붙는 영문 코드예요 (예: MV-01)" },
      { k: "desc", label: "한 줄 설명", type: "text" },
    ],
  },
  notes: {
    label: "작업 노트",
    blank: () => ({ id: uid("n"), title: "", date: "", workId: "", image: "", link: "", body: "" }),
    fields: [
      { k: "title", label: "제목", type: "text", req: true },
      { k: "date", label: "날짜 / 기간", type: "text", half: true, ph: "2025.09" },
      { k: "workId", label: "연결할 작품", type: "select", half: true, options: workOptions },
      { k: "body", label: "본문", type: "textarea", tall: true, hint: "줄을 \"- \"로 시작하면 목록으로 보여요. 빈 줄로 문단을 나눠요." },
      { k: "image", label: "이미지", type: "image" },
      { k: "link", label: "관련 링크", type: "text", ph: "https://" },
    ],
  },
  projects: {
    label: "개인 프로젝트",
    blank: () => ({ id: uid("p"), title: "", category: "", status: "진행 중", progress: 0, started: "", tagline: "", desc: "", tags: [], image: "", banner: "", cover: "", link: "", linkLabel: "", body: "", closing: "" }),
    fields: [
      { k: "title", label: "프로젝트 이름", type: "text", req: true },
      { k: "category", label: "분류", type: "text", ph: "AI Music · Creative Project" },
      { k: "status", label: "상태", type: "select", half: true, options: () => ["진행 중", "준비 중", "완료", "보류"].map(s => [s, s]) },
      { k: "started", label: "시작", type: "text", half: true, ph: "2026.12" },
      { k: "progress", label: "진행률", type: "range", hint: "0%로 두면 진행률 막대를 숨겨요." },
      { k: "tagline", label: "한 줄 소개", type: "textarea", hint: "카드 제목 바로 아래 굵게 나와요." },
      { k: "desc", label: "짧은 소개", type: "textarea" },
      { k: "tags", label: "키워드", type: "list", ph: "쉼표로 구분" },
      { k: "image", label: "카드 이미지", type: "image", hint: "비워두면 아래 '글자 표지'로 보여요." },
      { k: "banner", label: "상세 화면 맨 위 이미지", type: "image", hint: "비워두면 카드 이미지를 써요." },
      { k: "cover", label: "글자 표지", type: "text", ph: "찬.zip", hint: "이미지가 없을 때 크게 보이는 글자예요." },
      { k: "link", label: "링크", type: "text", ph: "https://" },
      { k: "linkLabel", label: "링크 버튼 이름", type: "text", ph: "인스타그램 보기" },
      { k: "body", label: "상세 내용", type: "textarea", tall: true, hint: "## 큰 제목 · ### 작은 제목 · - 목록 · 항목 | 내용 (표) · ![설명](images/사진.jpg) (사진). 내용을 적으면 카드를 눌러 상세 화면을 열 수 있어요." },
      { k: "closing", label: "마무리 한 줄", type: "text" },
    ],
  },
};

const SITE_FIELDS = [
  { k: "name", label: "사이트 이름", type: "text" },
  { k: "eyebrow", label: "첫 화면 작은 제목", type: "text" },
  { k: "heroTitle", label: "첫 화면 큰 제목", type: "textarea", hint: "줄바꿈이 그대로 보여요" },
  { k: "heroSub", label: "첫 화면 설명", type: "textarea" },
  { k: "email", label: "이메일 (맨 아래 표시)", type: "text" },
];
const ABOUT_FIELDS = [
  { k: "name", label: "이름", type: "text", half: true },
  { k: "nameEn", label: "영문 이름", type: "text", half: true },
  { k: "photo", label: "프로필 사진", type: "image" },
  { k: "bio", label: "소개글", type: "textarea", tall: true },
  { k: "tools", label: "편집 툴", type: "list", hint: "쉼표(,)로 구분" },
  { k: "gear", label: "장비 · 자격", type: "list", hint: "쉼표(,)로 구분" },
  { k: "career", label: "경력", type: "rows" },
  { k: "education", label: "학력", type: "rows" },
];

/* ───────── 폼 그리기 / 읽기 ───────── */
const ytId = v => {
  v = (v || "").trim();
  const m = v.match(/(?:youtu\.be\/|v=|shorts\/|embed\/|live\/)([\w-]{11})/);
  return m ? m[1] : /^[\w-]{11}$/.test(v) ? v : v;
};

function fieldHTML(f, v) {
  const id = "f_" + f.k;
  const hint = f.hint ? `<small class="hint">${esc(f.hint)}</small>` : "";
  const ph = f.ph ? ` placeholder="${esc(f.ph)}"` : "";
  const wrap = (inner, cls = "") => `<div class="field${f.half ? " half" : ""} ${cls}" data-k="${f.k}" data-type="${f.type}">${inner}</div>`;
  switch (f.type) {
    case "check":
      return wrap(`<label class="check"><input type="checkbox" id="${id}" ${v ? "checked" : ""}><span>${esc(f.label)}</span></label>`);
    case "select":
      return wrap(`<label for="${id}">${esc(f.label)}</label><select id="${id}">${f.options().map(([val, txt]) => `<option value="${esc(val)}" ${val === v ? "selected" : ""}>${esc(txt)}</option>`).join("")}</select>${hint}`);
    case "textarea":
      return wrap(`<label for="${id}">${esc(f.label)}</label><textarea id="${id}" rows="${f.tall ? 12 : 4}"${ph}>${esc(v)}</textarea>${hint}`);
    case "list":
      return wrap(`<label for="${id}">${esc(f.label)}</label><input id="${id}" value="${esc((v || []).join(", "))}"${ph}>${hint}`);
    case "range":
      return wrap(`<label for="${id}">${esc(f.label)} <b class="range-val">${+v || 0}%</b></label><input type="range" id="${id}" min="0" max="100" step="5" value="${+v || 0}">${hint}`);
    case "youtube":
      return wrap(`<label for="${id}">${esc(f.label)}</label><input id="${id}" value="${esc(v)}" placeholder="https://youtu.be/...">${hint}<div class="preview yt-preview">${v ? `<img src="https://img.youtube.com/vi/${esc(v)}/hqdefault.jpg" alt="">` : ""}</div>`);
    case "image":
      return wrap(`<label for="${id}">${esc(f.label)}</label>
        <div class="img-row"><input id="${id}" value="${esc(v)}" placeholder="images/파일이름.jpg 또는 https://..."><label class="btn btn-ghost file-btn">사진 고르기<input type="file" accept="image/*" hidden></label></div>${hint}
        <div class="preview img-preview">${v ? `<img src="${esc(v)}" alt="">` : ""}</div>`);
    case "rows":
      return wrap(`<label>${esc(f.label)}</label>
        <div class="rows">${(v || []).map(rowHTML).join("")}</div>
        <button type="button" class="btn btn-ghost add-row">+ 한 줄 추가</button>`);
    default:
      return wrap(`<label for="${id}">${esc(f.label)}${f.req ? " *" : ""}</label><input id="${id}" value="${esc(v)}"${ph}${f.req ? " required" : ""}>${hint}`);
  }
}
const rowHTML = (r = { period: "", text: "" }) => `
  <div class="row">
    <input class="r-period" value="${esc(r.period)}" placeholder="2025.01 – 2025.12">
    <input class="r-text" value="${esc(r.text)}" placeholder="내용">
    <button type="button" class="mini" data-row="up" aria-label="위로">↑</button>
    <button type="button" class="mini" data-row="down" aria-label="아래로">↓</button>
    <button type="button" class="mini del" data-row="del" aria-label="삭제">✕</button>
  </div>`;

function readForm(form, fields) {
  const out = {};
  fields.forEach(f => {
    const box = $(`.field[data-k="${f.k}"]`, form);
    const input = $("#f_" + f.k, box);
    switch (f.type) {
      case "check": out[f.k] = input.checked; break;
      case "range": out[f.k] = +input.value; break;
      case "list": out[f.k] = input.value.split(",").map(s => s.trim()).filter(Boolean); break;
      case "youtube": out[f.k] = ytId(input.value); break;
      case "rows":
        out[f.k] = $$(".row", box).map(r => ({ period: $(".r-period", r).value.trim(), text: $(".r-text", r).value.trim() })).filter(r => r.period || r.text);
        break;
      default: out[f.k] = input.value.trim();
    }
  });
  return out;
}

// 폼 안의 동작(미리보기, 사진 고르기, 줄 추가 등)
function wireForm(form) {
  form.addEventListener("input", e => {
    const box = e.target.closest(".field");
    if (!box) return;
    if (box.dataset.type === "range") $(".range-val", box).textContent = e.target.value + "%";
    if (box.dataset.type === "youtube") {
      const id = ytId(e.target.value);
      $(".yt-preview", box).innerHTML = /^[\w-]{11}$/.test(id) ? `<img src="https://img.youtube.com/vi/${id}/hqdefault.jpg" alt="">` : "";
    }
    if (box.dataset.type === "image" && e.target.matches("input:not([type=file])")) {
      const v = e.target.value.trim();
      $(".img-preview", box).innerHTML = v ? `<img src="${esc(v)}" alt="">` : "";
    }
  });
  form.addEventListener("change", async e => {
    if (!e.target.matches("input[type=file]")) return;
    const file = e.target.files[0];
    if (!file) return;
    const box = e.target.closest(".field");
    const name = file.name.replace(/\s+/g, "_");
    const path = "images/" + name;
    $(".img-row input:not([type=file])", box).value = path;
    $(".img-preview", box).innerHTML = `<img src="${URL.createObjectURL(file)}" alt="">`;
    if (dirHandle) {
      try {
        await writeFile(await dirHandle.getDirectoryHandle("images", { create: true }), name, file);
        toast(`images/${name} 으로 복사했어요.`);
      } catch (err) { alert("사진을 복사하지 못했어요: " + err.message); }
    } else {
      toast(`사진 파일(${name})을 CK작업실/images 폴더에 직접 복사해 주세요. 폴더를 연결하면 자동으로 복사돼요.`, 7000);
    }
  });
  form.addEventListener("click", e => {
    if (e.target.matches(".add-row")) {
      $(".rows", e.target.closest(".field")).insertAdjacentHTML("beforeend", rowHTML());
      return;
    }
    const act = e.target.dataset.row;
    if (!act) return;
    const row = e.target.closest(".row");
    if (act === "del") row.remove();
    if (act === "up" && row.previousElementSibling) row.parentNode.insertBefore(row, row.previousElementSibling);
    if (act === "down" && row.nextElementSibling) row.parentNode.insertBefore(row.nextElementSibling, row);
  });
}

/* ───────── 목록 화면 ───────── */
function itemView(key, item) {
  if (key === "works") {
    const g = data.genres.find(x => x.id === item.genre);
    const thumb = item.image || (item.yt ? `https://img.youtube.com/vi/${item.yt}/mqdefault.jpg` : "");
    return {
      thumb, title: item.title || "(제목 없음)",
      sub: [g ? g.name : "장르 없음", item.year, item.award && `🏅 ${item.award}`, item.featured && "⭐ 대표작"].filter(Boolean).join(" · "),
    };
  }
  if (key === "genres") {
    const n = data.works.filter(w => w.genre === item.id).length;
    return { badge: `${data.genres.indexOf(item) + 1}관`, title: item.name, sub: `${item.code || "-"} · 작품 ${n}편 · ${item.desc || ""}` };
  }
  if (key === "notes") {
    const w = data.works.find(x => x.id === item.workId);
    return { thumb: item.image, title: item.title || "(제목 없음)", sub: [item.date, w && `🎬 ${w.title}`].filter(Boolean).join(" · ") };
  }
  if (key === "projects") return { thumb: item.image, title: item.title, sub: [item.status, item.category, item.progress ? `${item.progress}%` : ""].filter(Boolean).join(" · ") };
}

function renderList(key) {
  const S = SCHEMAS[key];
  let list = data[key];
  let filterBar = "";
  if (key === "works") {
    const counts = g => data.works.filter(w => w.genre === g).length;
    filterBar = `<div class="filters">
      <button class="chip ${workFilter === "all" ? "on" : ""}" data-filter="all">전체 ${data.works.length}</button>
      ${data.genres.map(g => `<button class="chip ${workFilter === g.id ? "on" : ""}" data-filter="${esc(g.id)}">${esc(g.name)} ${counts(g.id)}</button>`).join("")}
    </div>`;
    if (workFilter !== "all") list = list.filter(w => w.genre === workFilter);
  }
  const intro = {
    works: "상영관(장르)별로 나오는 작품이에요. 공모전 작품은 '공모전' 상영관을 고르고 공모전 이름과 수상 결과를 적어주세요.",
    genres: "사이트의 상영관 순서예요. 순서를 바꾸면 '1관, 2관…' 번호도 바뀌어요.",
    notes: "작업하며 남긴 기록이에요. 작품을 연결하면 그 작품 티켓에도 노트가 나와요.",
    projects: "지금 하고 있는 개인 프로젝트예요. 상세 내용을 적으면 사이트에서 카드를 눌러 자세히 볼 수 있어요.",
  }[key];

  $("#main").innerHTML = `
    <div class="main-head">
      <div><h1>${S.label}</h1><p>${intro}</p></div>
      <button class="btn btn-primary" data-add="${key}">+ ${S.label} 추가</button>
    </div>
    ${filterBar}
    <ul class="list">
      ${list.length ? list.map(item => {
        const v = itemView(key, item);
        return `<li class="item" data-id="${esc(item.id)}">
          ${v.badge ? `<span class="item-badge">${esc(v.badge)}</span>` : `<span class="item-thumb">${v.thumb ? `<img src="${esc(v.thumb)}" alt="" loading="lazy">` : ""}</span>`}
          <button class="item-main" data-edit="${esc(item.id)}"><b>${esc(v.title)}</b><small>${esc(v.sub)}</small></button>
          <span class="item-actions">
            <button class="mini" data-move="-1" aria-label="위로">↑</button>
            <button class="mini" data-move="1" aria-label="아래로">↓</button>
            <button class="mini" data-edit="${esc(item.id)}">수정</button>
          </span>
        </li>`;
      }).join("") : `<li class="list-empty">아직 없어요. 오른쪽 위 버튼으로 추가해 보세요.</li>`}
    </ul>`;
}

function move(key, id, dir) {
  const arr = data[key];
  const i = arr.findIndex(x => x.id === id);
  let j = i + dir;
  if (key === "works" && workFilter !== "all") while (arr[j] && arr[j].genre !== workFilter) j += dir;
  if (!arr[j]) return;
  [arr[i], arr[j]] = [arr[j], arr[i]];
  commit();
  render();
}

/* ───────── 편집 서랍 ───────── */
let editing = null; // { key, id, isNew }

function openDrawer(key, id) {
  const S = SCHEMAS[key];
  const isNew = !id;
  const item = isNew ? S.blank() : data[key].find(x => x.id === id);
  editing = { key, id: item.id, isNew, draft: item };
  $("#drawerTitle").textContent = `${S.label} ${isNew ? "추가" : "수정"}`;
  const form = $("#drawerForm");
  form.innerHTML = S.fields.map(f => fieldHTML(f, item[f.k])).join("");
  $("#drawerDelete").hidden = isNew;
  $("#drawerWrap").hidden = false;
  document.body.style.overflow = "hidden";
  setTimeout(() => $("input:not([type=checkbox]):not([type=file]), select", form)?.focus(), 50);
}
function closeDrawer() {
  $("#drawerWrap").hidden = true;
  document.body.style.overflow = "";
  editing = null;
}
// 유튜브 썸네일을 images/thumbs 폴더에 받아두기 (폴더가 연결돼 있을 때만)
async function saveYtThumb(yt) {
  const thumbs = await (await dirHandle.getDirectoryHandle("images", { create: true })).getDirectoryHandle("thumbs", { create: true });
  for (const q of ["maxresdefault", "sddefault", "hqdefault"]) {
    const res = await fetch(`https://i.ytimg.com/vi/${yt}/${q}.jpg`).catch(() => null);
    if (!res || !res.ok) continue;
    const blob = await res.blob();
    const bmp = await createImageBitmap(blob).catch(() => null);
    if (!bmp || bmp.width <= 120) continue; // 없는 화질이면 회색 120px 이미지가 옴
    await writeFile(thumbs, `${yt}.jpg`, blob);
    return `images/thumbs/${yt}.jpg`;
  }
  return "";
}

async function applyDrawer() {
  const { key, id, isNew, draft } = editing;
  const S = SCHEMAS[key];
  const form = $("#drawerForm");
  const val = readForm(form, S.fields);
  const missing = S.fields.find(f => f.req && !val[f.k]);
  if (missing) { alert(`'${missing.label}'을(를) 입력해 주세요.`); return; }
  if (key === "genres" && !val.code) val.code = val.name.toUpperCase().slice(0, 6);
  if (key === "works" && val.yt && !val.image && dirHandle) {
    $("#drawerApply").disabled = true;
    try { val.image = await saveYtThumb(val.yt); if (val.image) toast("유튜브 썸네일을 포스터로 저장했어요."); }
    catch (e) { /* 실패하면 사이트에서 유튜브 썸네일을 바로 불러와요 */ }
    $("#drawerApply").disabled = false;
  }
  if (isNew) data[key].push({ ...draft, ...val });
  else Object.assign(data[key].find(x => x.id === id), val);
  commit();
  closeDrawer();
  render();
  toast(isNew ? "추가했어요." : "수정했어요.");
}
function deleteFromDrawer() {
  const { key, id } = editing;
  const item = data[key].find(x => x.id === id);
  if (key === "genres") {
    const n = data.works.filter(w => w.genre === id).length;
    if (n) { alert(`이 상영관에 작품이 ${n}편 있어요. 작품을 다른 상영관으로 옮기거나 지운 뒤에 삭제할 수 있어요.`); return; }
  }
  const name = item.title || item.name || "이 항목";
  if (!confirm(`'${name}'을(를) 삭제할까요?\n[파일로 저장]하기 전까지는 [저장 안 한 수정 버리기]로 되돌릴 수 있어요.`)) return;
  data[key] = data[key].filter(x => x.id !== id);
  if (key === "works") data.notes.forEach(n => { if (n.workId === id) n.workId = ""; });
  commit();
  closeDrawer();
  render();
  toast("삭제했어요.");
}

/* ───────── 기본 정보 / 소개 (바로 편집) ───────── */
function renderObject(key) {
  const fields = key === "site" ? SITE_FIELDS : ABOUT_FIELDS;
  const title = key === "site" ? "기본 정보" : "소개 · 경력";
  const desc = key === "site" ? "사이트 이름과 첫 화면 문구예요." : "맨 아래 '관장 소개'에 나오는 내용이에요.";
  $("#main").innerHTML = `
    <div class="main-head"><div><h1>${title}</h1><p>${desc}</p></div></div>
    <form class="form panel" id="objForm" autocomplete="off">${fields.map(f => fieldHTML(f, data[key][f.k])).join("")}</form>
    <div class="sticky-apply"><button class="btn btn-primary" id="objApply">변경 내용 적용</button></div>`;
  const form = $("#objForm");
  wireForm(form);
  $("#objApply").onclick = () => {
    Object.assign(data[key], readForm(form, fields));
    commit();
    toast("적용했어요.");
  };
}

function renderHelp() {
  $("#main").innerHTML = `
    <div class="main-head"><div><h1>사용법</h1><p>관리자 페이지로 사이트 내용을 바꾸는 방법이에요.</p></div></div>
    <div class="panel help">
      <h3>1. 수정하기</h3>
      <p>왼쪽 메뉴에서 바꿀 곳을 고르고 <b>수정</b> 또는 <b>추가</b>를 누르세요. 적용하면 이 브라우저에 초안으로 자동 보관돼요. 사이트를 새로고침하면 위쪽에 파란 안내가 뜨면서 초안이 미리 보여요.</p>
      <h3>2. 파일로 저장하기</h3>
      <p><b>Chrome · Edge</b>: [📁 폴더 연결]로 <b>CK작업실</b> 폴더를 한 번 고르면, [파일로 저장]을 누를 때마다 <code>js/data.js</code>에 바로 저장돼요. 사진을 고르면 <code>images</code> 폴더에 자동으로 복사돼요.</p>
      <p><b>Safari 등</b>: [파일로 저장]을 누르면 <code>data.js</code>가 내려받아져요. 이 파일을 <code>CK작업실/js</code> 폴더의 data.js에 덮어쓰고, 새 사진은 <code>images</code> 폴더에 넣어주세요.</p>
      <h3>3. 인터넷에 올릴 때</h3>
      <p>CK작업실 폴더를 통째로 올리면 돼요. 관리자 페이지는 내 컴퓨터의 파일만 고치고 서버에는 아무것도 쓰지 않아요. 그래도 다른 사람이 보지 않게 하려면 <code>admin.html</code>, <code>js/admin.js</code>, <code>css/admin.css</code>는 빼고 올려도 돼요.</p>
      <h3>팁</h3>
      <ul>
        <li>작업 노트 본문에서 줄을 <code>- </code>로 시작하면 목록으로 보여요.</li>
        <li>공모전 작품은 상영관을 '공모전'으로 고르고 공모전 이름·수상 결과를 적으면 🏅 표시가 붙어요.</li>
        <li>실수했다면 오른쪽 위 ⋯ → [저장 안 한 수정 버리기]로 마지막 저장 상태로 돌아가요.</li>
      </ul>
    </div>`;
}

/* ───────── 탭 전환 ───────── */
function render() {
  $$("#side button").forEach(b => b.classList.toggle("active", b.dataset.tab === tab));
  if (SCHEMAS[tab]) renderList(tab);
  else if (tab === "help") renderHelp();
  else renderObject(tab);
}

/* ───────── 이벤트 ───────── */
$("#side").addEventListener("click", e => {
  const b = e.target.closest("[data-tab]");
  if (!b) return;
  tab = b.dataset.tab;
  render();
  $("#main").scrollTop = 0;
});

$("#main").addEventListener("click", e => {
  const add = e.target.closest("[data-add]");
  if (add) return openDrawer(add.dataset.add);
  const edit = e.target.closest("[data-edit]");
  if (edit) return openDrawer(tab, edit.dataset.edit);
  const mv = e.target.closest("[data-move]");
  if (mv) return move(tab, mv.closest(".item").dataset.id, +mv.dataset.move);
  const f = e.target.closest("[data-filter]");
  if (f) { workFilter = f.dataset.filter; render(); }
});

wireForm($("#drawerForm"));
$("#drawerApply").onclick = applyDrawer;
$("#drawerDelete").onclick = deleteFromDrawer;
$("#drawerForm").addEventListener("submit", e => { e.preventDefault(); applyDrawer(); });
$$("[data-drawer-close]").forEach(el => el.addEventListener("click", closeDrawer));
document.addEventListener("keydown", e => { if (e.key === "Escape" && editing) closeDrawer(); });

$("#btnFolder").onclick = connectFolder;
$("#btnSave").onclick = saveFile;
$("#btnMore").onclick = e => { e.stopPropagation(); $("#moreMenu").hidden = !$("#moreMenu").hidden; };
document.addEventListener("click", () => ($("#moreMenu").hidden = true));
$("#btnDownload").onclick = () => download("data.js", serialize());
$("#btnImport").onclick = () => $("#importFile").click();
$("#importFile").onchange = async e => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const text = await file.text();
    const json = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
    if (!json.works || !json.genres) throw new Error("CK작업실 데이터 파일이 아니에요.");
    if (!confirm("불러온 파일로 지금 내용을 바꿀까요?")) return;
    data = json;
    ["notes", "projects"].forEach(k => (data[k] = data[k] || []));
    commit();
    render();
    toast("불러왔어요. [파일로 저장]을 눌러야 사이트에 반영돼요.");
  } catch (err) {
    alert("불러오지 못했어요: " + err.message);
  } finally { e.target.value = ""; }
};
$("#btnDiscard").onclick = () => {
  if (!dirty) { toast("버릴 수정 사항이 없어요."); return; }
  if (!confirm("파일로 저장하지 않은 수정을 모두 버리고 마지막으로 저장한 상태로 돌아갈까요? 되돌릴 수 없어요.")) return;
  store.del(DRAFT_KEY);
  location.reload();
};

updateState();
render();
