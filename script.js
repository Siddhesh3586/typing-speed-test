"use strict";
const $ = (s) => document.querySelector(s);
const PASSAGES = {
  easy: [
    "the quick brown fox jumps over the lazy dog and runs into the green forest near the river bank",
    "practice makes a person perfect so type a little every day and watch your speed grow step by step",
    "a good morning starts with hot chai and a clear plan for the day ahead of you and your family",
    "she sells fresh mangoes at the market every summer and everyone in the town loves her sweet fruit",
    "learning a new skill takes time and patience but small daily effort always beats one big try",
    "the train left the station on time and crossed rivers fields and small towns under a bright sky"
  ],
  hard: [
    "Precision, not panic: the 42nd keystroke matters as much as the 1st — breathe, reset, and continue.",
    "In 2026, roughly 68% of office work involves a keyboard; fluency there quietly compounds daily.",
    "Wait — did the invoice say Rs. 12,450 or Rs. 12,540? Double-check before you hit 'send' at 9:30!",
    "Her password hint read: monsoon@home#7 — memorable, yet (thankfully) not guessable by strangers.",
    "The quarterly report (Q3) flagged 3 risks: delays, budget overruns, and one very stubborn server."
  ],
  code: [
    "const total = items.reduce((sum, item) => sum + item.price * item.qty, 0);",
    "if (user.isLoggedIn && user.role === 'admin') { showDashboard(); } else { redirect('/login'); }",
    "function debounce(fn, wait) { let t; return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), wait); }; }",
    "const res = await fetch('/api/users?page=2'); const data = await res.json(); console.log(data.length);",
    "for (let i = 0; i < arr.length; i++) { if (arr[i] % 2 === 0) evens.push(arr[i]); }"
  ],
  quotes: [
    "the best time to plant a tree was twenty years ago the second best time is now",
    "whether you think you can or you think you cannot you are usually right about it",
    "it always seems impossible until it is done and then it simply looks like common sense",
    "do not wait to strike till the iron is hot but make it hot by striking it again and again",
    "success is not final failure is not fatal it is the courage to continue that counts most"
  ]
};
const ROWS = ["1234567890", "qwertyuiop", "asdfghjkl", "zxcvbnm"];
const state = {
  duration: 30, level: "easy", target: "", typed: "", startedAt: null,
  timer: null, finished: false, keystrokes: 0, correctKeys: 0, streak: 0,
  sound: false, lastIndex: -1
};
const els = {
  passage: $("#passage"), passageSr: $("#passageSr"), paper: $("#paper"),
  input: $("#hiddenInput"), hint: $("#focusHint"), wpm: $("#wpmNow"),
  acc: $("#accNow"), time: $("#timeNow"), streak: $("#streakNow"),
  bar: $("#progressBar"), result: $("#result"), keyboard: $("#keyboard"),
  bestPill: $("#bestPill"), toast: $("#toast")
};
const store = {
  get(k, d) { try { const v = localStorage.getItem("typedost:" + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem("typedost:" + k, JSON.stringify(v)); } catch (e) {} }
};
let audioCtx = null;
function click(ok) {
  if (!state.sound) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.frequency.value = ok ? 880 : 220; o.type = "sine";
    g.gain.setValueAtTime(0.06, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.08);
    o.connect(g).connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime + 0.09);
  } catch (e) {}
}
function toast(msg) {
  els.toast.textContent = msg; els.toast.classList.add("show");
  clearTimeout(toast.t); toast.t = setTimeout(() => els.toast.classList.remove("show"), 2600);
}
function buildKeyboard() {
  els.keyboard.innerHTML = "";
  ROWS.forEach((row) => {
    const div = document.createElement("div"); div.className = "kb-row";
    [...row].forEach((k) => {
      const key = document.createElement("span"); key.className = "key"; key.dataset.key = k; key.textContent = k;
      div.appendChild(key);
    });
    els.keyboard.appendChild(div);
  });
  const div = document.createElement("div"); div.className = "kb-row";
  const space = document.createElement("span"); space.className = "key wide"; space.dataset.key = " "; space.textContent = "space";
  div.appendChild(space); els.keyboard.appendChild(div);
}
function flashKey(ch, ok) {
  const key = els.keyboard.querySelector('[data-key="' + CSS.escape(ch.toLowerCase()) + '"]');
  if (!key) return;
  key.classList.add(ok ? "hit" : "miss");
  setTimeout(() => key.classList.remove("hit", "miss"), 160);
}
function pickPassage() {
  const pool = PASSAGES[state.level];
  let next = pool[Math.floor(Math.random() * pool.length)];
  if (pool.length > 1 && next === state.target) next = pool[(pool.indexOf(next) + 1) % pool.length];
  // repeat short passages so 60s rounds never run dry
  while (next.length < state.duration * 6) next += " " + pool[Math.floor(Math.random() * pool.length)];
  return next;
}
function render() {
  const frag = document.createDocumentFragment();
  [...state.target].forEach((ch, i) => {
    const span = document.createElement("span");
    span.className = "ch" + (i < state.typed.length ? (state.typed[i] === ch ? " done" : " wrong") : i === state.typed.length ? " current" : "");
    span.textContent = ch; frag.appendChild(span);
  });
  els.passage.replaceChildren(frag);
  const next = state.target[state.typed.length];
  els.keyboard.querySelectorAll(".key.next").forEach((k) => k.classList.remove("next"));
  if (next) {
    const key = els.keyboard.querySelector('[data-key="' + CSS.escape(next.toLowerCase()) + '"]');
    if (key) key.classList.add("next");
  }
}
function metrics() {
  const elapsedMin = state.startedAt ? (Date.now() - state.startedAt) / 60000 : 0;
  let correct = 0;
  for (let i = 0; i < state.typed.length; i++) if (state.typed[i] === state.target[i]) correct++;
  const wrong = state.typed.length - correct;
  const wpm = elapsedMin > 0.01 ? Math.round((correct / 5) / elapsedMin) : 0;
  const raw = elapsedMin > 0.01 ? Math.round((state.typed.length / 5) / elapsedMin) : 0;
  const acc = state.keystrokes ? Math.round((state.correctKeys / state.keystrokes) * 100) : 100;
  return { correct, wrong, wpm, raw, acc, elapsedMin };
}
function updateStats() {
  const m = metrics();
  els.wpm.textContent = m.wpm;
  els.acc.textContent = m.acc + "%";
  els.streak.textContent = state.streak;
  const left = state.startedAt ? Math.max(0, state.duration - (Date.now() - state.startedAt) / 1000) : state.duration;
  els.time.textContent = Math.ceil(left);
  els.bar.style.width = (state.startedAt ? Math.min(100, ((state.duration - left) / state.duration) * 100) : 0) + "%";
  return left;
}
function grade(wpm) {
  if (wpm >= 80) return "🚀 Keyboard ustaad! Office wale hairan reh jayenge.";
  if (wpm >= 60) return "🔥 Bahut tez! Professional level ke bilkul paas.";
  if (wpm >= 45) return "💪 Solid speed — roz ke kaam ke liye perfect.";
  if (wpm >= 30) return "🌱 Achhi shuruaat! Thoda practice aur speed double.";
  if (wpm >= 15) return "🐢 Slow and steady — accuracy pe dhyaan do, speed khud aayegi.";
  return "⌨️ Pehla kadam ho gaya. Ek aur round, bhai!";
}
function finish() {
  if (state.finished) return;
  state.finished = true; clearInterval(state.timer);
  const m = metrics();
  const best = store.get("best", 0);
  const isBest = m.wpm > best && m.correct > 10;
  if (isBest) store.set("best", m.wpm);
  const history = store.get("history", []);
  history.push({ wpm: m.wpm, acc: m.acc, level: state.level, duration: state.duration, at: Date.now() });
  store.set("history", history.slice(-10));
  $("#finalAcc").textContent = m.acc + "%";
  $("#finalRaw").textContent = m.raw;
  $("#finalChars").textContent = m.correct + " / " + m.wrong;
  $("#finalBest").textContent = Math.max(best, m.wpm) + " WPM";
  $("#grade").textContent = grade(m.wpm);
  $("#newBest").hidden = !isBest;
  els.result.hidden = false;
  els.result.scrollIntoView({ behavior: "smooth", block: "nearest" });
  // count-up
  const el = $("#finalWpm"); const start = performance.now();
  (function tick(now) {
    const p = Math.min(1, (now - start) / 800);
    el.textContent = Math.round(m.wpm * (1 - Math.pow(1 - p, 3)));
    if (p < 1) requestAnimationFrame(tick);
  })(start);
  renderHistory(); updateBestPill();
  els.hint.textContent = "Round khatm! Neeche result dekho, phir ek aur round 👇";
  els.hint.classList.remove("hide");
}
function reset(newText) {
  clearInterval(state.timer);
  state.typed = ""; state.startedAt = null; state.finished = false;
  state.keystrokes = 0; state.correctKeys = 0; state.streak = 0;
  if (newText || !state.target) state.target = pickPassage();
  els.input.value = ""; els.result.hidden = true;
  els.passageSr.textContent = state.target;
  els.hint.textContent = "👆 Tap here and start typing — timer starts on your first key";
  els.hint.classList.remove("hide");
  render(); updateStats();
}
function onType() {
  if (state.finished) { els.input.value = state.typed; return; }
  const value = els.input.value;
  if (value.length > state.target.length) { els.input.value = state.typed; return; }
  if (value.length > state.typed.length) {
    const ch = value[value.length - 1];
    const expected = state.target[value.length - 1];
    state.keystrokes++;
    if (ch === expected) { state.correctKeys++; state.streak++; click(true); flashKey(ch, true); }
    else {
      state.streak = 0; click(false); flashKey(ch, false);
      els.paper.classList.remove("shake"); void els.paper.offsetWidth; els.paper.classList.add("shake");
    }
    if (!state.startedAt) {
      state.startedAt = Date.now();
      els.hint.classList.add("hide");
      state.timer = setInterval(() => { if (updateStats() <= 0) finish(); }, 200);
    }
  }
  state.typed = value;
  render(); updateStats();
  if (state.typed.length >= state.target.length) finish();
}
function renderHistory() {
  const history = store.get("history", []);
  const bars = $("#historyBars");
  $("#historyEmpty").style.display = history.length ? "none" : "block";
  bars.innerHTML = "";
  const max = Math.max(40, ...history.map((h) => h.wpm));
  history.forEach((h) => {
    const col = document.createElement("div"); col.className = "bar-col";
    col.title = h.wpm + " WPM · " + h.acc + "% · " + h.level + " · " + h.duration + "s";
    col.innerHTML = '<div class="bar" style="height:' + Math.max(6, (h.wpm / max) * 100) + '%"></div><span>' + h.wpm + "</span>";
    bars.appendChild(col);
  });
}
function updateBestPill() {
  const best = store.get("best", 0);
  els.bestPill.textContent = best ? "🏆 Best " + best + " WPM" : "Best — WPM";
}
function focusInput() { els.input.focus({ preventScroll: true }); els.paper.classList.add("focused"); }
els.paper.addEventListener("click", focusInput);
els.paper.addEventListener("focus", focusInput);
els.input.addEventListener("input", onType);
els.input.addEventListener("paste", (e) => { e.preventDefault(); toast("Paste nahi chalega bhai 😄 Type karo!"); });
els.input.addEventListener("blur", () => els.paper.classList.remove("focused"));
document.querySelectorAll("[data-time]").forEach((b) => b.addEventListener("click", () => {
  document.querySelectorAll("[data-time]").forEach((x) => x.classList.toggle("active", x === b));
  state.duration = Number(b.dataset.time); reset(true); focusInput();
}));
document.querySelectorAll("[data-level]").forEach((b) => b.addEventListener("click", () => {
  document.querySelectorAll("[data-level]").forEach((x) => x.classList.toggle("active", x === b));
  state.level = b.dataset.level; reset(true); focusInput();
}));
$("#restartBtn").addEventListener("click", () => { reset(false); focusInput(); });
$("#newTextBtn").addEventListener("click", () => { reset(true); focusInput(); });
$("#againBtn").addEventListener("click", () => { reset(true); window.scrollTo({ top: 0, behavior: "smooth" }); setTimeout(focusInput, 350); });
$("#copyBtn").addEventListener("click", async () => {
  const m = metrics();
  const text = "⌨️ TypeMetrics pe mera score: " + m.wpm + " WPM, " + m.acc + "% accuracy (" + state.duration + "s, " + state.level + "). Tum kitna kar sakte ho?";
  try { await navigator.clipboard.writeText(text); toast("Result copy ho gaya 📋"); }
  catch (e) { toast(text); }
});
$("#clearHistory").addEventListener("click", () => { store.set("history", []); renderHistory(); toast("History saaf ho gayi"); });
$("#soundBtn").addEventListener("click", (e) => {
  state.sound = !state.sound;
  e.currentTarget.textContent = state.sound ? "🔊" : "🔇";
  e.currentTarget.setAttribute("aria-pressed", String(state.sound));
});
$("#themeBtn").addEventListener("click", (e) => {
  const dark = document.body.classList.toggle("dark");
  store.set("dark", dark); e.currentTarget.textContent = dark ? "☀️" : "🌙";
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && document.activeElement === $("#restartBtn")) return;
  if ((e.key === "Tab") && state.startedAt && !state.finished) { /* let focus move */ }
});
if (store.get("dark", false)) { document.body.classList.add("dark"); $("#themeBtn").textContent = "☀️"; }
buildKeyboard(); reset(true); renderHistory(); updateBestPill();
