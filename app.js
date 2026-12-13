/* ================= ДАННЫЕ =================
   Прогнозы хранятся в базе Supabase (подключение в config.js, ввод на странице admin.html).
   Здесь вручную правится только турнирная таблица. */
let MATCHES = [];
/* Турнирная таблица (данные sport.ua на 11.12.2026): T("Команда", игры, победы, ничьи, поражения, забито, пропущено). */
const T = (team, p=0, w=0, d=0, l=0, gf=0, ga=0) => ({team, p, w, d, l, gf, ga});
const STANDINGS = [
  T("Барселона",16,15,0,1,62,18), T("Реал Мадрид",16,12,1,3,39,14), T("Атлетико",16,11,1,4,35,20),
  T("Бетис",15,9,3,3,27,22), T("Севилья",16,7,5,4,28,23), T("Атлетик",15,6,5,4,25,16),
  T("Реал Сосьедад",16,7,1,8,26,34), T("Вильярреал",15,6,3,6,24,20), T("Алавес",15,5,5,5,22,21),
  T("Расинг",15,6,2,7,24,35), T("Осасуна",15,5,4,6,16,24), T("Депортиво",15,4,6,5,19,23),
  T("Райо Вальекано",15,5,3,7,18,28), T("Эспаньол",15,4,5,6,16,16), T("Валенсия",15,4,4,7,13,21),
  T("Сельта",15,2,7,6,13,18), T("Хетафе",15,3,4,8,8,24), T("Леванте",15,2,6,7,19,27),
  T("Эльче",16,2,6,8,17,26), T("Малага",15,0,5,10,13,34)
];
/* ================= КОНЕЦ БЛОКА ДАННЫХ ================= */

const esc = x => String(x).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const NAMES = {"1":"Победа хозяев", "X":"Ничья", "2":"Победа гостей"};
const $ = id => document.getElementById(id);
const fmt = iso => new Date(iso).toLocaleString("ru-RU", {day:"numeric", month:"long", hour:"2-digit", minute:"2-digit"});
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
const counter = (n, label) => `<div class="counter"><b>${n}</b><span>${label}</span></div>`;
const valid = m => new Date(m.madeAt) < new Date(m.date);   // прогноз сделан до матча?

function evalPick(m, p){            // "win" | "lose" | "push" (возврат)
  const [h, a] = m.result.split("-").map(Number);
  if (p.t === "1x2") return (h > a ? "1" : h < a ? "2" : "X") === p.v ? "win" : "lose";
  if (p.t === "dc") return p.v.includes(h > a ? "1" : h < a ? "2" : "X") ? "win" : "lose";
  if (p.t === "combo") {
    const r = p.legs.map(l => evalPick(m, l));
    return r.includes("lose") ? "lose" : r.every(x => x === "push") ? "push" : "win";
  }
  if (p.t === "btts") return ((h > 0 && a > 0) === (p.v === "yes")) ? "win" : "lose";
  let d;
  if (p.t === "hcp") d = (p.team === "home" ? h - a : a - h) + p.line;
  else { const g = p.t === "total" ? h + a : (p.team === "home" ? h : a); d = (p.v === "over" ? g - p.line : p.line - g); }
  return d > 0 ? "win" : d < 0 ? "lose" : "push";
}
const tn = (m, p) => p.team === "home" ? m.home : m.away;
function label(m, p){
  const ov = p.v === "over" ? "больше" : "меньше";
  if (p.t === "1x2") return NAMES[p.v];
  if (p.t === "dc") return "Двойной шанс " + p.v;
  if (p.t === "combo") return p.legs.map(l => label(m, l)).join(" и ");
  if (p.t === "btts") return "Обе команды забьют: " + (p.v === "yes" ? "да" : "нет");
  if (p.t === "total") return `Тотал ${ov} ${p.line}`;
  if (p.t === "itotal") return `Инд. тотал ${tn(m, p)} ${ov} ${p.line}`;
  return `Фора ${tn(m, p)} ${p.line > 0 ? "+" : ""}${p.line}`;
}
const code = p => p.t === "combo" ? p.legs.map(code).join("+") : p.t === "1x2" || p.t === "dc" ? p.v : p.t === "btts" ? "ОЗ" : p.t === "hcp" ? "Ф" : (p.t === "total" ? "Т" : "ИТ") + (p.v === "over" ? "Б" : "М");

function results(){                 // все засчитанные прогнозы с итогом
  return MATCHES.filter(m => m.result && valid(m)).flatMap(m => m.picks.map(p => ({m, p, r: evalPick(m, p)})));
}
function countdown(m){
  const ms = new Date(m.date) - new Date();
  if (ms <= 0) return "матч начался";
  return `до матча: ${Math.floor(ms / 864e5)} д ${Math.floor(ms % 864e5 / 36e5)} ч`;
}
function pickHtml(m, p){
  const mark = !m.result ? "" : !valid(m) ? "➖" : {win:"✅", lose:"❌", push:"↩ возврат"}[evalPick(m, p)];
  return `<div class="pk"><span class="mark">${mark}</span><span class="pick">${code(p)}</span><b>${label(m, p)}</b>${p.conf ? ` <span class="dots">${"●".repeat(p.conf)}${"○".repeat(5 - p.conf)}</span>` : ""}<p>${esc(p.why || "")}</p></div>`;
}
function head(m){
  return `<div class="meta">Тур ${m.round}, ${fmt(m.date)}${m.demo ? '<span class="demo">демо</span>' : ""}</div>`;
}
function card(m){
  const ok = valid(m);
  return `<div class="match ${ok ? "" : "late"}">${head(m)}<div class="teams">${m.home} против ${m.away}</div>
    ${m.picks.map(p => pickHtml(m, p)).join("")}${imgsBlock(m)}
    <div class="lock">${ok ? "🔒 Зафиксирован " + fmt(m.madeAt) + ", " + countdown(m) : "Сделан после старта, не засчитывается"}</div></div>`;
}
function imgsBlock(m){
  return m.hasImgs ? `<details class="lz" data-id="${m.id}"><summary>Форма команд (скриншоты)</summary></details>` : "";
}
document.addEventListener("toggle", async e => {   // картинки грузятся, только когда раскрыли блок
  const d = e.target;
  if (!d.classList || !d.classList.contains("lz") || !d.open || d.dataset.done) return;
  d.dataset.done = 1;
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/matches?id=eq.${d.dataset.id}&select=imgs`, {headers:{apikey:SUPABASE_KEY}});
    const [row] = await r.json();
    d.insertAdjacentHTML("beforeend", (row.imgs || []).map(i => `<figure class="shot"><img src="${esc(i.src)}" alt="${esc(i.cap || "")}"><figcaption>${esc(i.cap || "")}</figcaption></figure>`).join(""));
  } catch (err) { d.insertAdjacentHTML("beforeend", "<p>Не удалось загрузить картинки.</p>"); }
}, true);
function statsBlock(m){
  if (!m.stats) return "";
  const rows = [["shots","Удары"],["corners","Угловые"],["fouls","Фолы"],["yellow","Жёлтые карточки"],["offsides","Офсайды"]];
  return `<details><summary>Метрики матча</summary><div class="mst">${rows.map(([k, t]) =>
    `<span>${m.stats[k][0]}</span><i>${t}</i><span>${m.stats[k][1]}</span>`).join("")}</div></details>`;
}

function renderHome(){
  const r = results(), w = r.filter(x => x.r === "win").length, l = r.filter(x => x.r === "lose").length;
  $("counters").innerHTML = counter(MATCHES.reduce((s, m) => s + m.picks.length, 0), "прогнозов всего") + counter(w, "верных") + counter(pct(w, w + l) + "%", "точность");
  const next = MATCHES.filter(m => !m.result).sort((a, b) => new Date(a.date) - new Date(b.date)).slice(0, 2);
  $("next").innerHTML = next.length ? next.map(card).join("") : "<p>Новых прогнозов пока нет. Загляни позже.</p>";
}
function renderPredictions(){
  const rd = $("fRound").value, t = $("fTeam").value;
  const list = MATCHES.filter(m => !m.result && (rd === "all" || m.round == rd) && (t === "all" || m.home === t || m.away === t))
    .sort((a, b) => new Date(a.date) - new Date(b.date));
  $("predList").innerHTML = list.length ? list.map(card).join("") : "<p>По этим фильтрам прогнозов нет. Сбрось фильтры.</p>";
}
function renderArchive(){
  const f = $("aFilter").value;
  const list = MATCHES.filter(m => m.result).sort((a, b) => new Date(b.date) - new Date(a.date))
    .filter(m => f === "all" || (valid(m) && m.picks.some(p => evalPick(m, p) === (f === "ok" ? "win" : "lose"))));
  $("archList").innerHTML = list.length ? list.map(m => `<div class="match ${valid(m) ? "" : "late"}">${head(m)}
    <div class="teams">${m.home} ${m.result} ${m.away}</div>${m.picks.map(p => pickHtml(m, p)).join("")}${imgsBlock(m)}${statsBlock(m)}</div>`).join("") : "<p>В архиве пока пусто.</p>";
}
function renderTable(){
  const rows = STANDINGS.map(s => ({...s, gd: s.gf - s.ga, pts: s.w * 3 + s.d})).sort((a, b) => b.pts - a.pts || b.gd - a.gd || b.gf - a.gf);
  const n = rows.length;
  $("tbl").innerHTML = "<tr><th>#</th><th>Команда</th><th>И</th><th>В</th><th>Н</th><th>П</th><th>Мячи</th><th>+/-</th><th>Очки</th></tr>" +
    rows.map((r, i) => `<tr class="${i < 4 ? "cl" : i >= n - 3 ? "rel" : ""}"><td>${i + 1}</td><td>${r.team}</td><td>${r.p}</td><td>${r.w}</td><td>${r.d}</td><td>${r.l}</td><td>${r.gf}-${r.ga}</td><td>${r.gd}</td><td><b>${r.pts}</b></td></tr>`).join("");
}
function renderStats(){
  const r = results(), w = r.filter(x => x.r === "win").length, l = r.filter(x => x.r === "lose").length, pu = r.length - w - l;
  $("sCounters").innerHTML = counter(w, "верных") + counter(l, "неверных") + counter(pu, "возвратов") + counter(pct(w, w + l) + "%", "точность");
  const rounds = [...new Set(r.map(x => x.m.round))].sort((a, b) => a - b);
  $("byRound").innerHTML = rounds.length ? rounds.map(n => {
    const g = r.filter(x => x.m.round === n), gw = g.filter(x => x.r === "win").length, gl = g.filter(x => x.r === "lose").length, v = pct(gw, gw + gl);
    return `<div class="bar"><span>Тур ${n}: ${gw} из ${gw + gl} (${v}%)</span><div style="width:${v}%"></div></div>`;
  }).join("") : "<p>Данных пока нет. Появятся после первых сыгранных матчей.</p>";
}
function fillFilters(){
  const rounds = [...new Set(MATCHES.map(m => m.round))].sort((a, b) => a - b);
  const teams = [...new Set(MATCHES.flatMap(m => [m.home, m.away]))].sort();
  $("fRound").innerHTML = '<option value="all">Все туры</option>' + rounds.map(x => `<option value="${x}">Тур ${x}</option>`).join("");
  $("fTeam").innerHTML = '<option value="all">Все команды</option>' + teams.map(t => `<option>${t}</option>`).join("");
}
function route(){
  const id = (location.hash || "#home").slice(1), page = $(id) ? id : "home";
  document.querySelectorAll(".page").forEach(p => p.classList.toggle("show", p.id === page));
  document.querySelectorAll("#nav a").forEach(a => a.classList.toggle("on", a.hash === "#" + page));
  ({home: renderHome, predictions: renderPredictions, archive: renderArchive, table: renderTable, stats: renderStats}[page] || (() => {}))();
  window.scrollTo(0, 0);
}
["fRound", "fTeam"].forEach(i => $(i).addEventListener("change", renderPredictions));
$("aFilter").addEventListener("change", renderArchive);
window.addEventListener("hashchange", route);
async function init(){
  const msg = t => document.querySelector("main").insertAdjacentHTML("afterbegin", `<p class="note" style="color:var(--yellow)">${t}</p>`);
  if (!SUPABASE_URL || !SUPABASE_KEY) msg("База данных не подключена: заполни config.js.");
  else try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/matches?select=id,round,home,away,kickoff,created_at,picks,result,has_imgs&order=kickoff.asc`, {headers:{apikey:SUPABASE_KEY}});
    if (!r.ok) throw new Error(r.status);
    MATCHES = (await r.json()).map(x => ({id:x.id, round:x.round, home:x.home, away:x.away, date:x.kickoff, madeAt:x.created_at, result:x.result, picks:x.picks, hasImgs:x.has_imgs}));
  } catch (e) { msg("Не удалось загрузить прогнозы. Обнови страницу позже."); }
  fillFilters(); route();
}
init();
