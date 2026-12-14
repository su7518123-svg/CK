/* ───────── CK작업실 · 화면 그리기 ─────────
   내용은 js/data.js 에 있어요. 수정은 admin.html(관리자 페이지)에서 하면 됩니다.
*/
const DRAFT_KEY = "ck-data-draft";

function loadData() {
  try {
    const draft = localStorage.getItem(DRAFT_KEY);
    if (draft) { document.getElementById("draftBar").hidden = false; return JSON.parse(draft); }
  } catch (e) { /* 초안이 없거나 읽을 수 없으면 원본 사용 */ }
  return window.CK_DATA;
}
const DATA = loadData();

/* ───────── 헬퍼 ───────── */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s = "") => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const safeUrl = u => (/^(https?:|mailto:|images\/|\.\/)/i.test(u || "") ? u : "");
const genreOf = id => DATA.genres.find(g => g.id === id);
const hallNo = id => DATA.genres.findIndex(g => g.id === id) + 1;
const worksIn = id => DATA.works.filter(w => w.genre === id);
const callNo = w => {
  const g = genreOf(w.genre);
  return `${g ? g.code : "ETC"}-${String(worksIn(w.genre).indexOf(w) + 1).padStart(2, "0")}`;
};
const ytThumb = id => `https://img.youtube.com/vi/${id}/hqdefault.jpg`;

/* 썸네일: 직접 넣은 이미지 → (없거나 깨지면) 유튜브 썸네일 → 그래도 안 되면 빈 포스터 */
function imgTag(w, cls = "") {
  const src = w.image || (w.yt ? ytThumb(w.yt) : "");
  if (!src) return `<span class="noimg ${cls}">${esc(w.title)}</span>`;
  return `<img class="${cls}" src="${esc(src)}" alt="${esc(w.title)}" loading="lazy" ${w.yt ? `data-yt="${esc(w.yt)}"` : ""}>`;
}
document.addEventListener("error", e => {
  const img = e.target;
  if (img.tagName !== "IMG") return;
  const yt = img.dataset.yt;
  if (yt && !img.dataset.tried) { img.dataset.tried = "1"; img.src = ytThumb(yt); return; }
  const ph = document.createElement("span");
  ph.className = "noimg " + img.className;
  ph.textContent = img.alt;
  img.replaceWith(ph);
}, true);

// 줄바꿈 텍스트 → 문단/목록 (줄이 "- "로 시작하면 목록)
// 본문 글쓰기 규칙: "## 제목", "### 작은 제목", "- 목록", "항목 | 내용"(표), "![설명](images/사진.jpg)"(사진)
function richText(text = "") {
  const out = []; let list = [], table = [], pics = [];
  const flush = () => {
    if (list.length) { out.push(`<ul>${list.join("")}</ul>`); list = []; }
    if (table.length) { out.push(`<dl class="doc-table">${table.join("")}</dl>`); table = []; }
    if (pics.length) { out.push(`<div class="doc-pics${pics.length > 1 ? " multi" : ""}">${pics.join("")}</div>`); pics = []; }
  };
  text.split("\n").forEach(line => {
    const t = line.trim();
    const pic = t.match(/^!\[(.*?)\]\((\S+?)\)$/);
    if (t.startsWith("- ")) { if (table.length || pics.length) flush(); list.push(`<li>${esc(t.slice(2))}</li>`); }
    else if (pic) { if (list.length || table.length) flush(); pics.push(`<figure><img src="${esc(pic[2])}" alt="${esc(pic[1])}" loading="lazy">${pic[1] ? `<figcaption>${esc(pic[1])}</figcaption>` : ""}</figure>`); }
    else if (t.includes(" | ")) {
      if (list.length || pics.length) flush();
      const [k, ...v] = t.split(" | ");
      table.push(`<div><dt>${esc(k)}</dt><dd>${esc(v.join(" | "))}</dd></div>`);
    }
    else {
      flush();
      if (t.startsWith("### ")) out.push(`<h5>${esc(t.slice(4))}</h5>`);
      else if (t.startsWith("## ")) out.push(`<h4>${esc(t.slice(3))}</h4>`);
      else if (t) out.push(`<p>${esc(t)}</p>`);
    }
  });
  flush();
  return out.join("");
}

/* ───────── 상단 ───────── */
function renderHero() {
  const s = DATA.site;
  document.title = `${s.name} — ${DATA.about.name} 영상 도서관`;
  $("#brandName").textContent = s.name.replace(/^CK/, "") || s.name;
  $("#heroEyebrow").textContent = s.eyebrow;
  $("#heroTitle").innerHTML = esc(s.heroTitle).replace(/\n/g, "<br>");
  $("#heroSub").textContent = s.heroSub;
  $("#footerName").textContent = `© 2026 ${s.name}`;
  $("#footerEmail").innerHTML = s.email ? `<a href="mailto:${esc(s.email)}">${esc(s.email)}</a>` : "";
}

/* ───────── 장르 탭 + 포스터 ───────── */
const visibleGenres = () => DATA.genres.filter(g => worksIn(g.id).length);
let currentGenre = "all"; // "all" 이면 장르별 가로 줄, 장르 id면 그 장르만 모아보기

function renderTabs() {
  const tabs = [["all", "전체", DATA.works.length], ...visibleGenres().map(g => [g.id, g.name, worksIn(g.id).length])];
  $("#tabs").innerHTML = tabs.map(([id, name, n]) =>
    `<button class="tab${id === currentGenre ? " active" : ""}" data-genre="${esc(id)}" role="tab" aria-selected="${id === currentGenre}">${esc(name)}<span>${n}</span></button>`
  ).join("");
}

function posterHTML(w) {
  const g = genreOf(w.genre);
  const badge = w.award ? `🏅 ${esc(w.award)}` : w.featured ? "대표작" : "";
  const meta = [w.year, w.runtime, w.team].filter(Boolean).map(esc).join(" · ");
  const sub = w.contest || w.series || [g ? g.name : "", w.year].filter(Boolean).join(" · ");
  return `
  <article class="poster" data-id="${esc(w.id)}">
    <div class="poster-frame" tabindex="0" role="button" aria-pressed="false" aria-label="${esc(w.title)} 정보 보기">
      ${imgTag(w, "poster-img")}
      ${badge ? `<span class="poster-badge${w.award ? " award" : ""}">${badge}</span>` : ""}
      <div class="poster-info">
        <p class="pi-code">${hallNo(w.genre)}관 · ${callNo(w)}</p>
        ${meta ? `<p class="pi-meta">${meta}</p>` : ""}
        ${(w.roles || []).length ? `<p class="pi-roles">${w.roles.map(esc).join(" · ")}</p>` : ""}
        <p class="pi-desc">${esc(w.desc)}</p>
        <div class="pi-actions">
          <button class="btn btn-blue" data-play="${esc(w.id)}">${w.yt ? "▶ 재생" : w.body ? "자세히 보기" : "크게 보기"}</button>
          ${safeUrl(w.link) ? `<a class="btn btn-grey" href="${esc(w.link)}" target="_blank" rel="noopener" aria-label="${esc(w.linkLabel || "원본 보기")}">↗</a>` : ""}
        </div>
      </div>
    </div>
    <h3 class="poster-title">${esc(w.title)}</h3>
    <p class="poster-sub">${esc(sub)}</p>
  </article>`;
}

const sorted = list => list.slice().sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0));

function renderHalls() {
  if (currentGenre === "all") {
    // 전체: 장르를 나누지 않고 단편영화 → 다큐 → … 순서로 쭉 이어서
    const list = visibleGenres().flatMap(g => sorted(worksIn(g.id)));
    $("#halls").innerHTML = `
      <section class="hall hall-one">
        <div class="hall-head">
          <h2>전체 작품 <em>${list.length}</em></h2>
        </div>
        <div class="grid">${list.map(posterHTML).join("")}</div>
      </section>`;
  } else {
    // 장르 하나: 그 장르 작품만 격자로
    const g = genreOf(currentGenre);
    const list = sorted(worksIn(currentGenre));
    $("#halls").innerHTML = `
      <section class="hall hall-one">
        <div class="hall-head">
          <div>
            <h2><span class="hall-no">${hallNo(g.id)}관</span>${esc(g.name)} <em>${list.length}</em></h2>
            ${g.desc ? `<p class="hall-desc">${esc(g.desc)}</p>` : ""}
          </div>
          <button class="more" data-genre="all">‹ 전체로</button>
        </div>
        <div class="grid">${list.map(posterHTML).join("")}</div>
      </section>`;
  }
}

function setGenre(id) {
  // 목록이 짧아지면 브라우저가 스크롤을 맨 아래로 밀어버리므로, 위치를 먼저 계산해 바로 이동
  // 탭 바는 상단에 고정(sticky)돼 있어서, 그 아래 목록(#halls)을 기준으로 계산
  const top = $("#halls").getBoundingClientRect().top + scrollY - $("#nav").offsetHeight - $("#works").offsetHeight;
  const wasBelow = scrollY > top;
  currentGenre = id;
  renderTabs();
  renderHalls();
  if (wasBelow || scrollY > top) window.scrollTo({ top, behavior: "instant" });
  const active = $(".tab.active");
  const bar = $("#tabs");
  if (active) bar.scrollTo({ left: active.offsetLeft - bar.clientWidth / 2 + active.offsetWidth / 2, behavior: "smooth" });
}

// 가로 줄이 넘칠 때만 화살표 보이기
function updateArrows() {
  $$(".hall").forEach(h => {
    const row = $(".row", h);
    if (!row) return;
    const over = row.scrollWidth > row.clientWidth + 4;
    $$(".arrow", h).forEach(a => (a.hidden = !over));
    const [prev, next] = $$(".arrow", h);
    if (prev) prev.disabled = row.scrollLeft < 4;
    if (next) next.disabled = row.scrollLeft + row.clientWidth > row.scrollWidth - 4;
  });
}
document.addEventListener("scroll", e => { if (e.target.classList && e.target.classList.contains("row")) updateArrows(); }, true);
addEventListener("resize", updateArrows);

/* 포스터 정보 열기/닫기 */
function flip(poster, on = !poster.classList.contains("flipped")) {
  $$(".poster.flipped").forEach(p => { if (p !== poster) setFlip(p, false); });
  setFlip(poster, on);
}
function setFlip(p, on) {
  p.classList.toggle("flipped", on);
  $(".poster-frame", p).setAttribute("aria-pressed", on);
}

/* ───────── 작업 노트 ───────── */
function renderNotes() {
  if (!DATA.notes.length) { $("#noteList").innerHTML = `<p class="empty">아직 작성한 노트가 없어요.</p>`; return; }
  $("#noteList").innerHTML = DATA.notes.map(n => {
    const w = DATA.works.find(x => x.id === n.workId);
    return `
    <details class="note">
      <summary>
        <span class="note-title"><b>${esc(n.title)}</b><small>${esc(n.date)}${w ? ` · ${esc(w.title)}` : ""}</small></span>
        <span class="chev" aria-hidden="true"></span>
      </summary>
      <div class="note-body">
        ${n.image ? `<img src="${esc(n.image)}" alt="" loading="lazy">` : ""}
        <div class="note-text">
          ${richText(n.body)}
          ${w || safeUrl(n.link) ? `<div class="note-links">
            ${w ? `<button class="link" data-play="${esc(w.id)}">${esc(w.title)} 보기 →</button>` : ""}
            ${safeUrl(n.link) ? `<a class="link" href="${esc(n.link)}" target="_blank" rel="noopener">관련 링크 ↗</a>` : ""}
          </div>` : ""}
        </div>
      </div>
    </details>`;
  }).join("");
}

/* ───────── 개인 프로젝트 ───────── */
function renderProjects() {
  if (!DATA.projects.length) { $("#projectList").innerHTML = `<p class="empty">지금 진행 중인 프로젝트가 없어요.</p>`; return; }
  $("#projectList").innerHTML = DATA.projects.map(p => {
    const pct = Math.max(0, Math.min(100, +p.progress || 0));
    const hasMore = (p.body || "").trim() || p.closing;
    return `
    <article class="project${hasMore ? " has-more" : ""}"${hasMore ? ` data-project="${esc(p.id)}" tabindex="0" role="button" aria-label="${esc(p.title)} 자세히 보기"` : ""}>
      <div class="project-cover">${projectCover(p, p.image)}</div>
      <div class="project-body">
        <div class="project-top">
          <span class="status ${statusCls[p.status] || ""}">${esc(p.status)}</span>
          ${p.category ? `<small>${esc(p.category)}</small>` : ""}
        </div>
        <h3>${esc(p.title)}</h3>
        ${p.tagline ? `<p class="tagline">${esc(p.tagline)}</p>` : ""}
        <p>${esc(p.desc)}</p>
        ${(p.tags || []).length ? `<div class="tags">${p.tags.map(t => `<span>${esc(t)}</span>`).join("")}</div>` : ""}
        ${pct ? `<div class="bar"><i style="width:${pct}%"></i></div><small class="pct">진행률 ${pct}%</small>` : ""}
        <div class="project-foot">
          ${p.started ? `<small>${esc(p.started)} 시작</small>` : "<span></span>"}
          ${hasMore ? `<span class="more-link">자세히 보기 ›</span>` : safeUrl(p.link) ? `<a class="more-link" href="${esc(p.link)}" target="_blank" rel="noopener">${esc(p.linkLabel || "바로가기")} ↗</a>` : ""}
        </div>
      </div>
    </article>`;
  }).join("");
}
const statusCls = { "진행 중": "on", "완료": "done" };
// 이미지가 없으면 글자로 만든 표지
const projectCover = (p, src) => src
  ? `<img src="${esc(src)}" alt="${esc(p.title)}" loading="lazy">`
  : `<div class="type-cover"><b>${esc(p.cover || p.title)}</b></div>`;

function openProject(id) {
  const p = DATA.projects.find(x => x.id === id);
  if (!p) return;
  lastFocus = document.activeElement;
  $("#mScreen").className = "m-screen is-banner";
  $("#mScreen").innerHTML = projectCover(p, p.banner || p.image);
  $("#mMeta").textContent = [p.category, p.status, p.started && `${p.started} 시작`].filter(Boolean).join(" · ");
  $("#mTitle").textContent = p.title;
  $("#mDesc").textContent = p.tagline || p.desc || "";
  $("#mDoc").innerHTML = richText(p.body || "") + (p.closing ? `<blockquote class="doc-closing">${esc(p.closing)}</blockquote>` : "");
  $("#mLinks").innerHTML = safeUrl(p.link) ? `<a class="btn btn-blue" href="${esc(p.link)}" target="_blank" rel="noopener">${esc(p.linkLabel || "바로가기")} ↗</a>` : "";
  showModal();
}

/* ───────── 소개 ───────── */
function renderAbout() {
  const a = DATA.about;
  const rows = list => list.map(r => `<li><span>${esc(r.period)}</span>${esc(r.text)}</li>`).join("");
  $("#aboutBox").innerHTML = `
    ${a.photo ? `<img class="about-photo" src="${esc(a.photo)}" alt="${esc(a.name)} 프로필 사진">` : ""}
    <div>
      <p class="about-name"><b>${esc(a.name)}</b> <span>${esc(a.nameEn)}</span></p>
      <p class="about-bio">${esc(a.bio)}</p>
      <ul class="tags">${[...a.tools, ...a.gear].map(t => `<li>${esc(t)}</li>`).join("")}</ul>
      <div class="about-cols">
        <div><h4>경력</h4><ul class="rows">${rows(a.career)}</ul></div>
        <div><h4>학력</h4><ul class="rows">${rows(a.education)}</ul></div>
      </div>
    </div>`;
}

/* ───────── 상영 모달 ───────── */
const modal = $("#modal");
let lastFocus = null;

function openModal(id) {
  const w = DATA.works.find(x => x.id === id);
  if (!w) return;
  const g = genreOf(w.genre);
  lastFocus = document.activeElement;
  $("#mScreen").className = "m-screen" + (w.yt ? (w.vertical ? " is-vertical" : "") : " is-photo");
  $("#mScreen").innerHTML = w.yt
    ? `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(w.yt)}?autoplay=1&rel=0" title="${esc(w.title)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`
    : imgTag(w);
  $("#mMeta").textContent = [`${hallNo(w.genre)}관 ${g ? g.name : ""}`, callNo(w), w.year].filter(Boolean).join(" · ");
  $("#mTitle").textContent = w.title;
  $("#mDesc").textContent = w.desc || "";
  const notes = DATA.notes.filter(n => n.workId === w.id);
  $("#mLinks").innerHTML = [
    w.yt && `<a class="btn btn-grey" href="https://youtu.be/${esc(w.yt)}" target="_blank" rel="noopener">유튜브에서 보기 ↗</a>`,
    safeUrl(w.link) && `<a class="btn btn-grey" href="${esc(w.link)}" target="_blank" rel="noopener">${esc(w.linkLabel || "원본 보기")} ↗</a>`,
    safeUrl(w.link2) && `<a class="btn btn-grey" href="${esc(w.link2)}" target="_blank" rel="noopener">${esc(w.link2Label || "관련 링크")} ↗</a>`,
    ...notes.map(n => `<a class="btn btn-grey" href="#notes" data-note="${esc(n.id)}">📝 ${esc(n.title)}</a>`),
  ].filter(Boolean).join("");
  const pics = (w.gallery || []).filter(Boolean);
  $("#mDoc").innerHTML = richText(w.body || "") + (pics.length ? `<h4>현장 스틸</h4><div class="doc-pics stills${w.vertical ? " tall" : ""}" style="grid-template-columns:repeat(${Math.min(pics.length, 3)},1fr)">${pics.map(p => `<figure><img src="${esc(p)}" alt="" loading="lazy"></figure>`).join("")}</div>` : "");
  showModal();
}
function showModal() {
  $(".modal-box", modal).scrollTop = 0;
  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
  $(".modal-x", modal).focus();
}
function closeModal() {
  modal.classList.remove("open");
  modal.setAttribute("aria-hidden", "true");
  $("#mScreen").innerHTML = "";
  document.body.style.overflow = "";
  lastFocus && lastFocus.focus();
}

/* ───────── 이벤트 ───────── */
document.addEventListener("click", e => {
  const note = e.target.closest("[data-note]");
  if (note) {
    e.preventDefault();
    closeModal();
    const idx = DATA.notes.findIndex(n => n.id === note.dataset.note);
    const el = $$("#noteList .note")[idx];
    if (el) { el.open = true; el.scrollIntoView({ behavior: "smooth", block: "center" }); }
    return;
  }
  if (e.target.closest("[data-close]")) return closeModal();

  const play = e.target.closest("[data-play]");
  if (play) return openModal(play.dataset.play);
  if (e.target.closest(".project a")) return; // 바깥 링크는 그대로
  const proj = e.target.closest("[data-project]");
  if (proj) return openProject(proj.dataset.project);
  if (e.target.closest(".poster a")) return; // 원본 링크는 그대로

  const genre = e.target.closest("[data-genre]");
  if (genre) return setGenre(genre.dataset.genre);

  const arrow = e.target.closest("[data-scroll]");
  if (arrow) {
    const row = $(".row", arrow.closest(".hall"));
    row.scrollBy({ left: +arrow.dataset.scroll * row.clientWidth * 0.85, behavior: "smooth" });
    return;
  }

  const frame = e.target.closest(".poster-frame");
  if (frame) return flip(frame.closest(".poster"));
  $$(".poster.flipped").forEach(p => setFlip(p, false)); // 바깥을 누르면 앞면으로
});

document.addEventListener("keydown", e => {
  if (e.key === "Escape") {
    if (modal.classList.contains("open")) closeModal();
    else $$(".poster.flipped").forEach(p => setFlip(p, false));
  }
  if ((e.key === "Enter" || e.key === " ") && e.target.matches("[data-project]")) {
    e.preventDefault();
    openProject(e.target.dataset.project);
  }
  if ((e.key === "Enter" || e.key === " ") && e.target.matches(".poster-frame")) {
    e.preventDefault();
    flip(e.target.closest(".poster"));
  }
});

$("#draftOff").addEventListener("click", () => {
  if (confirm("관리자 페이지의 초안을 지우고 원본(data.js)으로 볼까요? 파일로 저장하지 않은 수정 내용은 사라져요.")) {
    try { localStorage.removeItem(DRAFT_KEY); } catch (e) {}
    location.reload();
  }
});

addEventListener("scroll", () => $("#nav").classList.toggle("scrolled", scrollY > 8), { passive: true });

/* ───────── 시작 ───────── */
renderHero();
renderTabs();
renderHalls();
renderNotes();
renderProjects();
renderAbout();
addEventListener("load", updateArrows);
