(function () {
  const C = window.COUNTS, L = window.Leak;
  const today = L.gameDay(new Date()); // YYYY-MM-DD in Mexico City, the same for the whole family
  const pairs = L.dailyPairs(C, today);
  const KEY = "cual-se-filtro", URL = "https://matmat202.github.io/cual-se-filtro/";
  const $ = id => document.getElementById(id);
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
  const picks = L.restore(saved, today, pairs);
  let i = picks.length;
  function save() { try { localStorage.setItem(KEY, JSON.stringify({ date: today, picks })); } catch (e) {} }

  // The word, sized by the page's .fit rule so it never breaks mid-word on a narrow phone.
  function fit(el, w) { el.className = "fit"; el.textContent = w; el.style.setProperty("--len", w.length); return el; }

  function show() {
    const p = pairs[i];
    $("progress").textContent = `${i + 1} de ${pairs.length}`;
    $("verdict").textContent = "";
    $("next").hidden = true;
    $("pair").replaceChildren(...p.map(w => {
      const b = document.createElement("button");
      b.className = "pw"; b.dataset.w = w;
      b.append(fit(document.createElement("span"), w));
      b.onclick = () => pick(w);
      return b;
    }));
  }

  function pick(w) {
    const p = pairs[i], ok = L.isRight(C, p, w);
    picks.push(w); save();
    const [hi, lo] = C[p[0]] > C[p[1]] ? p : [p[1], p[0]];
    for (const b of $("pair").children) {
      b.disabled = true;
      b.classList.add(b.dataset.w === hi ? "win" : "lose");
      const n = document.createElement("span");
      n.className = "n"; n.textContent = L.fmt(C[b.dataset.w]) + " veces";
      b.append(n);
    }
    $("verdict").innerHTML = "";
    const s = document.createElement("span");
    s.className = ok ? "ok" : "bad"; s.textContent = ok ? "¡Correcto! " : "No. ";
    $("verdict").append(s, `“${hi}” aparece ${L.ratioText(C[hi], C[lo])} que “${lo}”.`);
    $("next").hidden = false;
    $("next").textContent = i + 1 < pairs.length ? "Siguiente" : "Ver resultado";
    $("next").focus();
  }

  function finish() {
    const right = picks.filter((w, k) => L.isRight(C, pairs[k], w)).length;
    $("game").hidden = true; $("done").hidden = false;
    $("score").textContent = `${right} de ${pairs.length}`;
    let hist = null;
    try { hist = JSON.parse(localStorage.getItem(KEY + "-dias")); } catch (e) {}
    hist = L.record(hist, today, right);
    try { localStorage.setItem(KEY + "-dias", JSON.stringify(hist)); } catch (e) {}
    $("streak").textContent = L.streakText(L.streak(hist, today));
    dist(L.tally(hist, today));
    $("share-line").textContent = L.shareText(C, pairs, picks, today, URL).split("\n")[1];
    $("review").replaceChildren(...L.review(C, pairs, picks).map(row));
    tick(); setInterval(tick, 3e4);
  }

  // Your scores so far, one bar per score from 10 down to your lowest day; today's bar is the dark one. A first
  // day has nothing to compare, so the panel waits for a second.
  function dist(t) {
    if (t.played < 2) return;
    const top = Math.max(...t.bins);
    $("dist-avg").textContent = L.tallyText(t);
    $("dist").replaceChildren(...L.tallyRows(t).map(s => {
      const n = t.bins[s], li = document.createElement("li");
      if (s === t.today) li.className = "today";
      const k = document.createElement("span"); k.className = "k"; k.textContent = s;
      const bar = document.createElement("span"); bar.className = "bar";
      bar.style.width = `calc(${n / top} * (100% - 4em) + 2em)`;
      bar.textContent = n;
      li.append(k, bar);
      li.setAttribute("aria-label", `${s} de 10: ${n === 1 ? "1 día" : n + " días"}`);
      return li;
    }));
    $("dist-box").hidden = false;
  }

  // When the next ten come out, on Mexico City's clock. A tab left open past midnight
  // offers the new day instead of counting to the one after.
  function tick() {
    const now = new Date();
    if (L.gameDay(now) !== today) { $("next-ten").textContent = ""; $("new-day").hidden = false; return; }
    $("next-ten").textContent = L.nextText(L.untilNext(now));
  }
  $("new-day").onclick = () => location.reload();

  // One answer row: [mark] winner (count) > loser (count); the player's tap underlined.
  function row(r) {
    const li = document.createElement("li");
    if (r.pick !== undefined) {
      li.className = r.ok ? "ok-row" : "bad-row";
      const mark = document.createElement("span");
      mark.className = "mark"; mark.textContent = r.ok ? "✅" : "❌";
      mark.setAttribute("aria-label", r.ok ? "acertaste" : "fallaste");
      li.append(mark);
    }
    const cell = (w, n) => {
      const d = document.createElement("span");
      d.className = "w" + (w === r.pick ? " picked" : "");
      const b = fit(document.createElement("b"), w);
      const c = document.createElement("span"); c.className = "c"; c.textContent = L.fmt(n);
      d.append(b, c);
      return d;
    };
    const gt = document.createElement("span"); gt.className = "gt"; gt.textContent = ">";
    li.append(cell(r.hi, r.hiN), gt, cell(r.lo, r.loN));
    return li;
  }

  // Yesterday's answers, for whoever missed the day. The game began 2026-11-03.
  const ayer = L.yesterday(C, today);
  if (ayer.date >= "2026-11-03" && ayer.rows.length) {
    const [y, m, d] = ayer.date.split("-").map(Number);
    $("ayer-date").textContent = new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
    $("ayer-list").replaceChildren(...ayer.rows.map(row));
    $("ayer").hidden = false;
  }

  $("next").onclick = () => (++i < pairs.length ? show() : finish());

  $("share").onclick = async () => {
    let hist = null;
    try { hist = JSON.parse(localStorage.getItem(KEY + "-dias")); } catch (e) {}
    const text = L.shareText(C, pairs, picks, today, URL, L.streak(hist, today));
    try {
      if (navigator.share) return await navigator.share({ text });
      await navigator.clipboard.writeText(text);
      $("share-out").textContent = "Copiado. Pégalo en el chat de la familia.";
    } catch (e) {
      if (e && e.name === "AbortError") return;
      $("share-out").textContent = text;
    }
  };

  $("check").onclick = async () => {
    const pw = $("mine").value, out = $("mine-out");
    if (!pw) return;
    out.textContent = "Revisando…";
    try {
      const buf = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(pw));
      const hex = [...new Uint8Array(buf)].map(x => x.toString(16).padStart(2, "0")).join("").toUpperCase();
      const r = await fetch("https://api.pwnedpasswords.com/range/" + hex.slice(0, 5), { headers: { "Add-Padding": "true" } });
      const n = r.ok ? L.countInRange(await r.text(), hex) : null;
      if (n === null) {
        // An error or a wifi login page is not "found nowhere": say so, keep the box for a retry.
        out.className = ""; out.textContent = `Have I Been Pwned no contestó bien${r.ok ? "" : ` (error ${r.status})`}. Inténtalo en un rato; esto no dice nada de tu contraseña.`;
        return;
      }
      const v = L.verdict(C, n, pw);
      out.className = v.cls; out.textContent = v.text;
    } catch (e) {
      out.className = ""; out.textContent = "No se pudo consultar ahora (¿sin internet?).";
      return;
    }
    $("mine").value = "";
  };
  // The phone keyboard's "Ir"/Enter checks too.
  $("mine").onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); $("check").click(); } };

  if (i >= pairs.length) finish(); else show();
})();
