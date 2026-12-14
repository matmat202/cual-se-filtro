// Pure logic for ¿Cuál se filtró más? — no DOM, so node can test it.
(function (root) {
  // Everybody already knows 123456 wins; these never appear in the daily ten.
  const GENERIC = new Set(["123456", "12345678", "123456789", "qwerty", "abc123",
    "111111", "000000", "1234", "2025", "1990"]);
  const MIN_RATIO = 1.25, MAX_RATIO = 10;

  // Words added after launch join the draw only from their date, so a day already
  // played (and saved on someone's phone) keeps its ten pairs.
  const DEBUT = {
    "2026-11-14": "necaxa pachuca xolos tuzos aguilas americanista leon barcelona realmadrid messi chicharito jose juan carlos miguel luis javier ricardo fernando roberto gabriela alejandra adriana veronica patricia rosa carmen maria ximena valeria regina santiago emiliano diego tequiero mibebe bebe novio novia mireina reina hermosa bonita guapo carino mexicano cerveza mezcal chilango guey frijol tortilla mariachi futbol tamal elote churro conejo aguila lobo diostebendiga jehova oaxaca cancun tijuana merida veracruz sinaloa chihuahua jalisco michoacan acapulco chiapas morelia queretaro",
    "2026-12-04": "cruzazul1 america10 monarcas eltri campeon lafiera antonio francisco manuel pedro rafael eduardo sergio jorge arturo alberto raul oscar hector martha laura monica claudia leticia silvia andrea paola karla brenda fatima camila renata natalia valentina leonardo sebastian preciosa chiquita gordito amormio tesoro abuelita hermano hermana mamita papito pozole chilaquiles mole horchata jalapeno jalapeño salsa selena luismiguel chente chespirito elchavo firulais canelo bombon chispa libertad esperanza felicidad secreto sanjudas guadalupana milagro zacatecas durango sonora hermosillo culiacan mazatlan saltillo torreon mexicali ensenada tampico xalapa cuernavaca yucatan guanajuato",
  };
  const since = {};
  for (const [d, ws] of Object.entries(DEBUT)) for (const w of ws.split(" ")) since[w] = d;

  function playable(counts, a, b) {
    const x = counts[a], y = counts[b];
    if (!(x > 0 && y > 0) || x === y) return false;
    const r = Math.max(x, y) / Math.min(x, y);
    return r >= MIN_RATIO && r <= MAX_RATIO;
  }

  // mulberry32: same date -> same ten pairs on every device.
  function rng(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function dateSeed(iso) { return Number(iso.replace(/-/g, "")); }

  // Ten pairs, no password used twice in one day. From FRESH on, none of the words drawn
  // in the WEEK before either: with ~220 words drawn at random, half of each day's twenty
  // had already come up that week. Days before FRESH draw as they always did (they were
  // played and saved on phones), so a day's ten depend on the days before it: memoised.
  const FRESH = "2026-12-06", WEEK = 6;
  const memo = new WeakMap();
  function draw(counts, iso, n, recent) {
    const words = Object.keys(counts).filter(w => !GENERIC.has(w) && !(since[w] > iso) && !recent.has(w)).sort();
    const r = rng(dateSeed(iso));
    const used = new Set(), out = [];
    for (let tries = 0; out.length < n && tries < 5000; tries++) {
      const a = words[Math.floor(r() * words.length)];
      const b = words[Math.floor(r() * words.length)];
      if (a === b || used.has(a) || used.has(b) || !playable(counts, a, b)) continue;
      used.add(a); used.add(b);
      out.push(r() < 0.5 ? [a, b] : [b, a]);
    }
    return out;
  }
  function dailyPairs(counts, iso, n = 10) {
    if (iso < FRESH || n !== 10) return draw(counts, iso, n, new Set());
    let m = memo.get(counts);
    if (!m) memo.set(counts, m = new Map());
    if (m.has(iso)) return m.get(iso).map(p => p.slice());
    // Fill forward from the last day known (or FRESH), so a year ahead is a loop, not a recursion.
    const todo = [];
    for (let d = iso; d >= FRESH && !m.has(d); d = dayBefore(d)) todo.unshift(d);
    for (const d of todo) {
      const recent = new Set();
      for (let k = 1, e = dayBefore(d); k <= WEEK; k++, e = dayBefore(e))
        for (const p of (e < FRESH ? draw(counts, e, 10, new Set()) : m.get(e))) for (const w of p) recent.add(w);
      let out = draw(counts, d, 10, recent);
      if (out.length < 10) out = draw(counts, d, 10, new Set()); // never a short day; the suite counts these
      m.set(d, out);
    }
    return m.get(iso).map(p => p.slice());
  }

  function isRight(counts, pair, pick) {
    const other = pair[0] === pick ? pair[1] : pair[0];
    return counts[pick] > counts[other];
  }

  function fmt(n) { return n.toLocaleString("es-MX"); }

  function ratioText(x, y) {
    const r = Math.max(x, y) / Math.min(x, y);
    return r >= 2 ? `${Math.round(r * 10) / 10} veces más` : `${Math.round((r - 1) * 100)}% más`;
  }

  // What the "¿Y la tuya?" box says. n = breach count, pw = what was typed (never stored).
  // A miss is only green when it is long and not one of the game's words with digits on it:
  // "Mty86!" is in no breach yet and is still short, and "rayados1986" is the first thing
  // anyone guessing tries.
  const LONG = 12;
  function poolBase(counts, pw) {
    const core = pw.toLowerCase().replace(/^[\d\W_]+|[\d\W_]+$/g, "");
    if (!core) return null;
    if (core in counts) return core;
    const plain = core.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    return plain in counts ? plain : null;
  }
  function verdict(counts, n, pw) {
    const len = [...pw].length, base = poolBase(counts, pw);
    const words = " Mejor: cuatro o más palabras al azar que no formen una frase conocida, y una distinta para cada cuenta.";
    const pool = base ? ` Es «${base}»${pw.toLowerCase() === base ? "" : " con algo pegado"}, una de las del juego: nombres, equipos y años son lo primero que prueba quien adivina contraseñas.` : "";
    if (n) return { cls: "bad", text: `Apareció ${fmt(n)} veces en filtraciones. Cámbiala donde la uses.${pool}${words}` };
    if (base) return { cls: "warn", text: `No aparece en filtraciones conocidas, pero tampoco es difícil de adivinar.${pool}${words}` };
    if (len < LONG) return { cls: "warn", text: `No aparece en filtraciones conocidas, pero es corta (${len} caracteres): una computadora prueba todas las de ese largo muy rápido.${words}` };
    return { cls: "ok", text: "No aparece en ninguna filtración conocida y es larga. Eso no la hace segura, pero es buena señal." };
  }

  // HIBP range body "SUFFIX:COUNT\r\n..." -> count for this full SHA-1 (hex, upper).
  // null when the body is not a range answer at all (an error page, a café's wifi login,
  // an empty reply): reading that as 0 told the user "No aparece en filtraciones conocidas".
  function countInRange(body, sha1) {
    const suf = sha1.slice(5).toUpperCase();
    const lines = String(body).split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    if (!lines.length || !lines.every(l => /^[0-9A-F]{35}:\d+$/.test(l))) return null;
    for (const line of lines) {
      const [s, n] = line.split(":");
      if (s === suf) return Number(n);
    }
    return 0;
  }

  // What a reload brings back: today's picks, in order, only while each one is still a
  // word of its pair. Anything else (another day, a stale data set, junk) starts fresh.
  function restore(saved, iso, pairs) {
    if (!saved || saved.date !== iso || !Array.isArray(saved.picks)) return [];
    const out = [];
    for (let k = 0; k < saved.picks.length && k < pairs.length; k++) {
      if (!pairs[k].includes(saved.picks[k])) return [];
      out.push(saved.picks[k]);
    }
    return out;
  }

  // The message a player sends the family: score, one mark per pair, the link.
  // The family chat reads "13 dic", not "2026-12-13". Months are spelled here, not asked
  // of the phone's Intl: a WebView without Spanish data would print "Dec" or "12".
  const MES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  function shortDate(iso) {
    const [, m, d] = iso.split("-").map(Number);
    return `${d} ${MES[m - 1]}`;
  }

  // Score line, marks, then (from a 2-day run) the streak, then the link. The streak is
  // what a sibling can answer in the chat; a first day or a broken run says nothing.
  function shareText(counts, pairs, picks, iso, url, st) {
    const marks = picks.map((w, k) => (isRight(counts, pairs[k], w) ? "✅" : "❌"));
    const right = marks.filter(m => m === "✅").length;
    const run = st && st.current >= 2 ? `🔥 ${st.current} días seguidos\n` : "";
    return `¿Cuál se filtró más? ${shortDate(iso)}: ${right}/${pairs.length}\n${marks.join("")}\n${run}${url}`;
  }

  // The day in review, one row per pair played: the more-leaked word first, both counts,
  // what the player tapped and whether it was right.
  function review(counts, pairs, picks) {
    return picks.map((pick, k) => {
      const p = pairs[k], [hi, lo] = counts[p[0]] > counts[p[1]] ? p : [p[1], p[0]];
      return { hi, lo, hiN: counts[hi], loN: counts[lo], pick, ok: pick === hi };
    });
  }

  // Days played, kept on the phone as {"YYYY-MM-DD": right}. A finished day is recorded
  // once (a reload rewrites the same score); junk in storage starts an empty history.
  function record(hist, iso, right) {
    const h = hist && typeof hist === "object" && !Array.isArray(hist) ? { ...hist } : {};
    h[iso] = right;
    return h;
  }
  // Calendar day before iso, in UTC so a DST night or month end never skips or repeats one.
  function dayBefore(iso) {
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10);
  }
  // current: days in a row ending today (or yesterday, if today is not played yet);
  // best: the longest such run ever; played: days with a score.
  function streak(hist, iso) {
    const days = Object.keys(hist || {}).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d) && d <= iso).sort();
    const has = new Set(days);
    let current = 0, d = has.has(iso) ? iso : dayBefore(iso);
    while (has.has(d)) { current++; d = dayBefore(d); }
    let best = 0, run = 0, prev = null;
    for (const x of days) { run = prev && dayBefore(x) === prev ? run + 1 : 1; best = Math.max(best, run); prev = x; }
    return { current, best, played: days.length };
  }

  // The line under the score. A first day has no run to report ("Racha: 1 día · 1 día
  // jugados" was every new player's first result): it says what tomorrow would make.
  function streakText(st) {
    const dias = n => n === 1 ? "1 día" : `${n} días`;
    if (st.played <= 1) return "🔥 Tu primer día. Juega mañana y llevas 2 días seguidos.";
    return `🔥 Racha: ${st.current === 1 ? "1 día" : dias(st.current) + " seguidos"}` +
      (st.best > st.current ? ` · tu mejor racha: ${dias(st.best)}` : "") + ` · ${dias(st.played)} jugados`;
  }

  // Your days at a glance: how many days ended 0..10, and the mean, from the same history
  // the streak reads. Only real days up to iso with a whole score 0..10 count.
  function tally(hist, iso) {
    const bins = Array(11).fill(0);
    let played = 0, sum = 0;
    for (const [d, n] of Object.entries(hist || {}))
      if (/^\d{4}-\d{2}-\d{2}$/.test(d) && d <= iso && Number.isInteger(n) && n >= 0 && n <= 10) { bins[n]++; played++; sum += n; }
    return { bins, played, avg: played ? Math.round(sum * 10 / played) / 10 : 0, today: hist && Number.isInteger(hist[iso]) ? hist[iso] : null };
  }
  // The scores to draw, high to low: 10 always (the goal), down to your lowest day. Rows
  // under it are only zeros: with every day 5..8, eleven bars were seven empty ones.
  function tallyRows(t) {
    const low = t.bins.findIndex(n => n > 0);
    const rows = [];
    for (let s = 10; s >= (low < 0 ? 10 : low); s--) rows.push(s);
    return rows;
  }
  function tallyText(t) {
    return `Promedio: ${t.avg.toFixed(1)} de 10 en ${t.played === 1 ? "1 día" : t.played + " días"}`;
  }

  // The game's date: Mexico City's calendar day, wherever the phone is. Keyed on the
  // phone's own zone, a player in California stayed on yesterday's ten for the two hours
  // after midnight at home, and shared a dated result nobody in the family had.
  const ZONE = "America/Mexico_City";
  function gameDay(now) {
    const p = {};
    for (const x of new Intl.DateTimeFormat("en-US", { timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now)) p[x.type] = x.value;
    return `${p.year}-${p.month}-${p.day}`;
  }

  // Milliseconds until the next ten: Mexico City's next midnight, read from its wall clock
  // (not the phone's), so a player in California is told the family's hour, not theirs.
  function untilNext(now) {
    const p = {};
    for (const x of new Intl.DateTimeFormat("en-US", { timeZone: ZONE, hourCycle: "h23", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(now)) p[x.type] = +x.value;
    return 864e5 - ((p.hour * 60 + p.minute) * 60 + p.second) * 1e3 - now.getUTCMilliseconds();
  }
  // "Las próximas diez salen en 3 h 5 min." Minutes round up, so it never reads "0 min".
  function nextText(ms) {
    const m = Math.max(1, Math.ceil(ms / 6e4)), h = Math.floor(m / 60), r = m % 60;
    const t = m < 60 ? `${m} min` : r ? `${h} h ${r} min` : `${h} h`;
    return `Las próximas diez salen en ${t}.`;
  }

  // Yesterday's ten for someone who missed it (or wants to argue about it): the same
  // pairs everybody got the day before iso, more-leaked word first, nobody's taps.
  function yesterday(counts, iso) {
    const d = dayBefore(iso);
    return { date: d, rows: dailyPairs(counts, d).map(p => {
      const [hi, lo] = counts[p[0]] > counts[p[1]] ? p : [p[1], p[0]];
      return { hi, lo, hiN: counts[hi], loN: counts[lo] };
    }) };
  }

  const api = { FRESH, WEEK, ZONE, gameDay, GENERIC, since, playable, dailyPairs, isRight, fmt, ratioText, countInRange, verdict, rng, restore, shortDate, shareText, review, record, dayBefore, streak, streakText, tally, tallyRows, tallyText, yesterday, untilNext, nextText };
  if (typeof module !== "undefined") module.exports = api; else root.Leak = api;
})(this);
