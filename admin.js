const TEAMS = ["Алавес","Атлетик","Атлетико","Барселона","Бетис","Валенсия","Вильярреал","Депортиво","Леванте","Малага","Осасуна","Райо Вальекано","Расинг","Реал Мадрид","Реал Сосьедад","Севилья","Сельта","Хетафе","Эльче","Эспаньол"];
const $ = id => document.getElementById(id);
const opts = a => a.map(([v, t]) => `<option value="${v}">${t}</option>`).join("");
const fmt = iso => new Date(iso).toLocaleString("ru-RU", {day:"numeric", month:"long", hour:"2-digit", minute:"2-digit"});
let token = sessionStorage.getItem("tk") || "";

function say(t, ok){ $("msg").className = "note " + (ok ? "ok" : "err"); $("msg").textContent = t; window.scrollTo(0, 0); }
async function refresh(){   // тихо обновляем вход, когда он истёк (раз в час)
  const rt = sessionStorage.getItem("rt"); if (!rt) return false;
  const r = await fetch(SUPABASE_URL + "/auth/v1/token?grant_type=refresh_token", {method:"POST", headers:{apikey:SUPABASE_KEY, "Content-Type":"application/json"}, body:JSON.stringify({refresh_token:rt})});
  if (!r.ok) return false;
  const j = await r.json(); token = j.access_token;
  sessionStorage.setItem("tk", token); sessionStorage.setItem("rt", j.refresh_token); return true;
}
async function api(path, o = {}){
  const go = () => fetch(SUPABASE_URL + path, {...o, headers:{apikey:SUPABASE_KEY, "Content-Type":"application/json", ...(token ? {Authorization:"Bearer " + token} : {}), ...(o.headers || {})}});
  let r = await go();
  if (r.status === 401 && await refresh()) r = await go();
  return r;
}
async function fail(r){
  let t = ""; try { const j = await r.json(); t = [j.message, j.details, j.hint, j.code].filter(Boolean).join(" | "); } catch (e) {}
  if (r.status === 401) { token = ""; sessionStorage.clear(); $("login").hidden = false; $("panel").hidden = true; $("lmsg").textContent = "Сессия истекла, войди снова."; return; }
  say("Ошибка " + r.status + ". " + t, false);
}

$("login").onsubmit = async e => {
  e.preventDefault();
  if (!SUPABASE_URL) { $("lmsg").textContent = "Сначала заполни config.js."; return; }
  const r = await fetch(SUPABASE_URL + "/auth/v1/token?grant_type=password", {method:"POST", headers:{apikey:SUPABASE_KEY, "Content-Type":"application/json"}, body:JSON.stringify({email:$("em").value, password:$("pw").value})});
  const j = await r.json();
  if (!r.ok) { $("lmsg").textContent = "Не удалось войти: " + (j.error_description || j.msg || r.status); return; }
  token = j.access_token; sessionStorage.setItem("tk", token); sessionStorage.setItem("rt", j.refresh_token); show();
};

function partEl(){
  const d = document.createElement("div"); d.className = "part";
  d.innerHTML = `<select class="pt"><option value="1x2">Исход</option><option value="dc">Двойной шанс</option><option value="btts">Обе забьют</option><option value="total">Тотал</option><option value="itotal">Инд. тотал</option><option value="hcp">Фора</option></select>
    <select class="pv"></select><select class="pm"><option value="home">хозяева</option><option value="away">гости</option></select>
    <input class="pl" type="number" step="0.5" placeholder="цифра" style="width:100px"><button type="button" class="x">✕</button>`;
  const sync = () => {
    const t = d.querySelector(".pt").value, v = d.querySelector(".pv");
    v.innerHTML = opts(t === "1x2" ? [["1","Победа хозяев"],["X","Ничья"],["2","Победа гостей"]] : t === "dc" ? [["1X","1X: хозяева не проиграют"],["12","12: ничьей не будет"],["X2","X2: гости не проиграют"]] : t === "btts" ? [["yes","Да"],["no","Нет"]] : [["over","Больше"],["under","Меньше"]]);
    v.hidden = t === "hcp";
    d.querySelector(".pm").hidden = !(t === "itotal" || t === "hcp");
    d.querySelector(".pl").hidden = !(t === "total" || t === "itotal" || t === "hcp");
  };
  d.querySelector(".pt").onchange = sync; d.querySelector(".x").onclick = () => d.remove(); sync();
  return d;
}
function readPart(d){
  const t = d.querySelector(".pt").value, o = {t};
  if (t !== "hcp") o.v = d.querySelector(".pv").value;
  if (t === "itotal" || t === "hcp") o.team = d.querySelector(".pm").value;
  if (t === "total" || t === "itotal" || t === "hcp") o.line = parseFloat(d.querySelector(".pl").value);
  return o;
}
function pickEl(){
  const d = document.createElement("fieldset"); d.className = "pick-b";
  d.innerHTML = `<legend>Прогноз</legend><div class="parts"></div>
    <div class="row"><button type="button" class="add">+ ещё часть (составной прогноз)</button>
    <select class="conf"><option value="">уверенность: не указывать</option><option>1</option><option>2</option><option>3</option><option>4</option><option>5</option></select></div>
    <textarea class="why" rows="3" placeholder="Твоя аналитика под этим прогнозом"></textarea>
    <div class="row" style="margin-top:.5rem"><button type="button" class="delp">Удалить прогноз</button></div>`;
  d.querySelector(".parts").append(partEl());
  d.querySelector(".add").onclick = () => d.querySelector(".parts").append(partEl());
  d.querySelector(".delp").onclick = () => d.remove();
  return d;
}
function shrink(file){   // уменьшаем скриншот, чтобы он занимал мало места
  return new Promise(res => {
    const r = new FileReader();
    r.onload = () => { const i = new Image(); i.onload = () => {
      const k = Math.min(1, 760 / i.width), c = document.createElement("canvas");
      c.width = i.width * k; c.height = i.height * k; c.getContext("2d").drawImage(i, 0, 0, c.width, c.height);
      res({src:c.toDataURL("image/jpeg", .72), cap:file.name.replace(/\.[^.]+$/, "")}); }; i.src = r.result; };
    r.readAsDataURL(file);
  });
}
const readImgs = files => Promise.all([...files].map(shrink));

$("newForm").onsubmit = async e => {
  e.preventDefault();
  const picks = [...document.querySelectorAll(".pick-b")].map(b => {
    const legs = [...b.querySelectorAll(".part")].map(readPart);
    const p = legs.length > 1 ? {t:"combo", legs} : legs[0];
    const c = b.querySelector(".conf").value; if (c) p.conf = +c;
    p.why = b.querySelector(".why").value.trim(); return p;
  });
  if (!picks.length || picks.some(p => (p.legs || [p]).some(x => "line" in x && isNaN(x.line)))) { say("Добавь прогноз и заполни цифры.", false); return; }
  if ($("nh").value === $("na").value) { say("Выбери разные команды.", false); return; }
  const body = {round:+$("nr").value, home:$("nh").value, away:$("na").value, kickoff:new Date($("nk").value).toISOString(), picks, imgs:await readImgs($("nf").files)};
  const r = await api("/rest/v1/matches", {method:"POST", body:JSON.stringify(body), headers:{Prefer:"return=minimal"}});
  if (!r.ok) return fail(r);
  say("Прогноз сохранён, время зафиксировано сервером.", true);
  $("newForm").reset(); $("picks").innerHTML = ""; $("picks").append(pickEl()); loadList();
};

async function loadList(){
  const r = await api("/rest/v1/matches?select=id,round,home,away,kickoff,result,has_imgs&order=kickoff.desc&limit=60");
  if (!r.ok) return fail(r);
  $("list").innerHTML = (await r.json()).map(m => {
    const past = new Date(m.kickoff) < new Date();
    return `<div class="match" data-id="${m.id}"><div class="meta">Тур ${m.round}, ${fmt(m.kickoff)}</div>
      <div class="teams">${m.home} – ${m.away}${m.result ? " " + m.result : ""}</div>
      <div class="row">${!m.result ? '<input class="sc" placeholder="счёт 2-1" size="7"><button data-act="res">Сохранить счёт</button>' + (past ? "" : " <span class='meta'>матч ещё не начался</span>") : ""}
      ${!past ? '<button class="delp" data-act="del">Удалить (до начала)</button>' : ""}
      <input class="im" type="file" accept="image/*" multiple><button data-act="img">Заменить скриншоты</button></div></div>`;
  }).join("") || "<p>Матчей пока нет.</p>";
}
$("list").onclick = async e => {
  const act = e.target.dataset.act; if (!act) return;
  const row = e.target.closest(".match"), id = row.dataset.id; let r;
  if (act === "res") {
    const v = row.querySelector(".sc").value.replace(/\s+/g, "").replace(/[:–—]/g, "-");
    if (!/^\d+-\d+$/.test(v)) { say("Счёт в формате 2-1.", false); return; }
    r = await api("/rest/v1/matches?id=eq." + id, {method:"PATCH", body:JSON.stringify({result:v}), headers:{Prefer:"return=minimal"}});
  } else if (act === "del") {
    if (!confirm("Удалить этот прогноз?")) return;
    r = await api("/rest/v1/matches?id=eq." + id, {method:"DELETE"});
  } else {
    const f = row.querySelector(".im").files; if (!f.length) { say("Выбери файлы.", false); return; }
    r = await api("/rest/v1/matches?id=eq." + id, {method:"PATCH", body:JSON.stringify({imgs:await readImgs(f)}), headers:{Prefer:"return=minimal"}});
  }
  if (!r.ok) return fail(r);
  say("Готово.", true); loadList();
};

function show(){
  $("login").hidden = true; $("panel").hidden = false;
  $("nh").innerHTML = $("na").innerHTML = opts(TEAMS.map(t => [t, t]));
  $("na").selectedIndex = 1; $("picks").innerHTML = ""; $("picks").append(pickEl());
  $("addPick").onclick = () => $("picks").append(pickEl());
  loadList();
}
if (token) show();
