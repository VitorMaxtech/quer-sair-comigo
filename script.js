"use strict";

/* ---------------------------------------------------------------
 * Dados: cada pergunta é um objeto. Para editar o quiz, mexa só aqui.
 *  - no: o jeito como o "Não" se recusa (veja NO_MODES).
 *  - timer: segundos (opcional). Ao zerar, conta como "sim".
 *  - yesMsg: reação ao "sim". timeoutMsg: reação ao tempo esgotado.
 * ------------------------------------------------------------- */
const QUESTIONS = [
  { no: "shrink", emoji: "👋", text: "Oi! Posso te fazer umas perguntas meio estranhas?", hint: "Prometo que são só 10.", yesMsg: "Ótimo, já começamos bem! 😄" },
  { no: "flee", emoji: "🥔", text: "Se você fosse um legume, aceitaria ser uma batata comigo?", hint: "Batatas são versáteis. Pense nisso.", yesMsg: "Purê de felicidade! 🥔💛" },
  { no: "swap", emoji: "🍕", text: "Você dividiria a última fatia de pizza comigo?", hint: "Pergunta séria. Muito séria.", yesMsg: "Isso é amor verdadeiro 🍕" },
  { no: "melt", emoji: "😂", text: "Rápido! Você ri de piada ruim?", hint: "Sem pensar muito…", timer: 6, yesMsg: "Então vou caprichar nas piores 😎", timeoutMsg: "Silêncio constrangedor… vou entender como sim 😏" },
  { no: "ghost", emoji: "🎬", text: "Toparia ver um filme e comentar tudo como se fosse crítica de cinema?", hint: "Filme de terror, de preferência 👻", yesMsg: "Cinco estrelas! ⭐⭐⭐⭐⭐" },
  { no: "turncoat", emoji: "🗺️", text: "Se a gente se perdesse, você culparia o GPS e não eu?", hint: "A culpa é sempre do GPS.", yesMsg: "Parceria de navegação aprovada 🧭" },
  { no: "shy", emoji: "☕", text: "Sem pensar: eu sou uma boa companhia pra um café?", hint: "O relógio está correndo!", timer: 7, yesMsg: "Já tô passando o café ☕", timeoutMsg: "O café esfriou, mas eu sei que era sim ☕" },
  { no: "multiply", emoji: "🍦", text: "Um encontro em que o plano B é sorvete te parece bom?", hint: "O plano A também é sorvete.", yesMsg: "Duas bolas, por favor! 🍨" },
  { no: "bureaucracy", emoji: "💓", text: "Seu coração acelerou um pouquinho agora?", hint: "Seja honesto(a)…", timer: 9, yesMsg: "O meu também 🥹", timeoutMsg: "Travou? Isso é um sim com certeza 💓" },
  { no: "final", emoji: "💘", text: "Então… quer sair comigo?", hint: "A pergunta mais importante de todas.", yesMsg: "AAAAAA! 💘" },
];

// Reações genéricas ao "Não", em escala crescente de drama
const NO_MSGS = [
  "Hmm, vou fingir que não vi isso 🙈",
  "Acho que seu dedo escorregou 🤔",
  "Tem certeza? Pensa com carinho 🥺",
  "O botão \"Não\" está de férias 🏖️",
  "Erro 404: \"não\" não encontrado 🤖",
  "Você é persistente… eu também 😤",
  "Isso já é teimosia, hein 😂",
];

const SHRINK_LABELS = ["Não", "Não?", "Hmm…", "nãozinho", "…"];
const FINAL_NO_LABELS = ["Não", "Tem certeza?", "Pensa bem…", "Última chance!", "Sim 💘"];
const BUREAUCRACY = [
  { label: "Tem certeza?", msg: "Protocolo nº 0001 aberto 📋" },
  { label: "Certeza absoluta?", msg: "Encaminhado ao setor responsável 🏢" },
  { label: "Assine aqui ✍️", msg: "Falta reconhecer firma 🖋️" },
  { label: "Enviar ao cartório 📨", msg: "O cartório fechou mais cedo 🙃" },
];

const YES_EMOJIS = ["💖", "✨", "😍", "🎉", "💘", "🥰"];
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- Elementos ---------- */
const $ = (id) => document.getElementById(id);
const el = {
  card: $("card"), emoji: $("emoji"), question: $("question"), hint: $("hint"),
  yes: $("btnYes"), no: $("btnNo"), toast: $("toast"), actions: $("actions"),
  app: document.querySelector(".app"),
  timer: $("timer"), timerBar: $("timerBar"), timerText: $("timerText"),
  progressFill: $("progressFill"), progressLabel: $("progressLabel"),
  finale: $("finale"), finaleSub: $("finaleSub"), again: $("btnAgain"),
  canvas: $("confetti"),
};

/* ---------- Estado ---------- */
const state = {
  idx: 0, attempts: 0, totalNo: 0, locked: false,
  timerRaf: 0, timerStart: 0, hiddenAt: 0,
  lastDodge: 0, lastPointer: "mouse", keyboard: false, confettiTimeout: 0,
  noTimeout: 0, busy: false, pops: 0, noIsYes: false,
};

const current = () => QUESTIONS[state.idx];
const mode = () => NO_MODES[current().no] || {};
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const dodged = () => { state.lastDodge = performance.now(); };

/* ---------- Renderização ---------- */
function render() {
  const q = current();
  state.attempts = 0;
  state.locked = false;

  el.emoji.textContent = q.emoji;
  el.question.textContent = q.text;
  el.hint.textContent = q.hint || "";
  el.yes.textContent = "Sim";
  el.yes.disabled = el.no.disabled = false;
  resetNoButton();
  updateScales();
  updateProgress(state.idx);

  el.card.classList.remove("is-entering");
  void el.card.offsetWidth; // reinicia a animação de entrada
  el.card.classList.add("is-entering");

  stopTimer();
  if (q.timer) startTimer(q.timer);
  // Quem navega por teclado não perde o foco entre perguntas
  if (state.keyboard) el.yes.focus({ preventScroll: true });
}

function updateProgress(done) {
  const total = QUESTIONS.length;
  el.progressFill.style.width = `${(done / total) * 100}%`;
  el.progressLabel.textContent = `${done}/${total}`;
}

// A cada "não", o "Sim" cresce e o "Não" encolhe
function updateScales() {
  const a = state.attempts;
  el.yes.style.setProperty("--yes-scale", Math.min(1 + a * 0.12, 1.8));
  el.no.style.setProperty("--no-scale", Math.max(1 - a * 0.07, 0.55));
}

/* ---------- Respostas ---------- */
function answerYes(msg) {
  if (state.locked) return;
  state.locked = true;
  stopTimer();
  el.yes.disabled = el.no.disabled = true;
  showToast(msg || current().yesMsg);
  burst(el.yes);
  updateProgress(state.idx + 1);

  setTimeout(() => {
    if (state.idx < QUESTIONS.length - 1) {
      state.idx++;
      render();
    } else {
      showFinale();
    }
  }, 1300);
}

function answerNo(msg) {
  if (state.locked) return;
  state.attempts++;
  state.totalNo++;
  showToast(msg || NO_MSGS[Math.min(state.attempts - 1, NO_MSGS.length - 1)]);
  el.card.classList.remove("is-shaking");
  void el.card.offsetWidth;
  el.card.classList.add("is-shaking");
  updateScales();
}

/* ---------------------------------------------------------------
 * Modos do "Não": cada pergunta usa um. Ganchos opcionais:
 *  near(px, py, d)  cursor se move (d = distância ao botão)
 *  press(e)         dedo/mouse encosta no botão
 *  enter / leave    ponteiro entra/sai do botão
 *  focus / blur     foco por teclado
 *  click()          clique que "pegou" o botão (padrão: answerNo)
 *  tick(ratio)      a cada quadro do timer (1 → 0)
 * ------------------------------------------------------------- */
const NO_MODES = {
  // 1. Encolhe a cada clique até desistir
  shrink: {
    click() {
      answerNo();
      el.no.textContent = SHRINK_LABELS[Math.min(state.attempts, SHRINK_LABELS.length - 1)];
      if (state.attempts >= SHRINK_LABELS.length - 1) {
        el.no.classList.add("is-poof");
        showToast("O \"Não\" desistiu e foi embora 😌");
        state.noTimeout = setTimeout(() => { el.no.hidden = true; }, 450);
      }
    },
  },

  // 2. Foge do cursor (versão suave)
  flee: {
    near(px, py, d) { if (d < 90) flee(px, py, 0.3); },
    press(e) { if (Math.random() < 0.5) { e.preventDefault(); flee(e.clientX, e.clientY, 0.3); } },
    focus() { const r = el.yes.getBoundingClientRect(); flee(r.left, r.top, 0.3); },
  },

  // 3. Troca de lugar com o "Sim"
  swap: {
    near(px, py, d) { if (d < 60) swap(); },
    press(e) { e.preventDefault(); swap(); },
    focus() { swap(); },
    click() { answerNo("Nossa, você é rápido(a)! 🍕"); },
  },

  // 4. Derrete de vergonha e volta
  melt: {
    near(px, py, d) { if (d < 80) melt(); },
    press(e) { e.preventDefault(); melt(); },
    focus() { melt(); },
    click() { if (!el.no.classList.contains("is-melting")) answerNo(); },
  },

  // 5. Vira fantasma quando o cursor chega perto
  ghost: {
    near(px, py, d) {
      if (d < 90) ghost(true);
      else if (d > 170) ghost(false);
    },
    press(e) {
      e.preventDefault();
      ghost(true);
      clearTimeout(state.noTimeout);
      state.noTimeout = setTimeout(() => ghost(false), 1500);
    },
    click() { if (!el.no.classList.contains("is-ghost")) answerNo("Você achou o fantasma! 👻"); },
  },

  // 6. No hover vira "Sim": o GPS recalcula a rota
  turncoat: {
    enter() { turn(true); },
    leave() { turn(false); },
    focus() { turn(true); },
    blur() { turn(false); },
    click() { answerYes("Recalculando rota… destino: \"sim\" 🧭"); },
  },

  // 7. Some junto com o tempo do timer
  shy: {
    tick(ratio) {
      const base = Math.max(1 - state.attempts * 0.07, 0.55);
      el.no.style.setProperty("--no-scale", Math.max(ratio, 0.15) * base);
      el.no.style.opacity = 0.25 + 0.75 * ratio;
    },
    click() { answerNo("Sem tempo pra \"não\", o café tá esfriando ☕"); },
  },

  // 8. Cada clique estoura o "Não" e nascem mais dois falsos
  multiply: {
    click() { pop(el.no); },
  },

  // 9. Burocracia: protocolo, assinatura, cartório… negado
  bureaucracy: {
    click() {
      const b = el.no;
      if (state.busy || b.classList.contains("is-denied")) return;
      state.busy = true;
      const step = state.attempts;
      b.textContent = "⏳ Processando…";
      b.classList.add("is-loading");
      state.noTimeout = setTimeout(() => {
        state.busy = false;
        b.classList.remove("is-loading");
        if (step < BUREAUCRACY.length) {
          b.textContent = BUREAUCRACY[step].label;
          answerNo(BUREAUCRACY[step].msg);
        } else {
          b.textContent = "❌ Negado";
          b.classList.add("is-denied");
          answerNo("Pedido de \"não\" indeferido pelo coração 💓");
        }
      }, 900);
    },
  },

  // 10. Foge com tudo; se for pego, vai cedendo até virar "Sim"
  final: {
    near(px, py, d) { if (!state.noIsYes && d < 200) flee(px, py, 1); },
    press(e) {
      if (!state.noIsYes && Math.random() < 0.85) { e.preventDefault(); flee(e.clientX, e.clientY, 1); }
    },
    focus() { if (!state.noIsYes) { const r = el.yes.getBoundingClientRect(); flee(r.left, r.top, 1); } },
    click() {
      if (state.noIsYes) return answerYes("Até o botão \"Não\" disse sim! 💘");
      answerNo();
      el.no.textContent = FINAL_NO_LABELS[Math.min(state.attempts, FINAL_NO_LABELS.length - 1)];
      if (state.attempts >= FINAL_NO_LABELS.length - 1) {
        state.noIsYes = true;
        el.no.classList.replace("btn--no", "btn--yes");
      }
    },
  },
};

/* ---------- Comportamentos usados pelos modos ---------- */
function resetNoButton() {
  const b = el.no;
  clearTimeout(state.noTimeout);
  if (b.parentElement !== el.actions) el.actions.appendChild(b);
  el.actions.classList.remove("is-swapped");
  document.querySelectorAll(".btn--decoy").forEach((d) => d.remove());
  b.className = "btn btn--no";
  b.style.cssText = "";
  b.textContent = "Não";
  b.hidden = false;
  Object.assign(state, { busy: false, pops: 0, noIsYes: false });
}

function flee(px, py, k) {
  const now = performance.now();
  if (now - state.lastDodge < 120) return; // evita "teleporte" contínuo
  dodged();

  const b = el.no;
  const rect = b.getBoundingClientRect();

  // Primeira fuga: tira o botão do card (backdrop-filter/transform viram
  // containing block de "position: fixed") e o fixa onde ele está
  if (!b.classList.contains("is-fleeing")) {
    document.body.appendChild(b);
    b.style.left = `${rect.left}px`;
    b.style.top = `${rect.top}px`;
    b.classList.add("is-fleeing");
    if (state.keyboard) b.focus({ preventScroll: true });
    void b.offsetWidth;
  }

  b.style.setProperty("--flee-speed", `${0.4 - k * 0.3}s`);

  // Sorteia alguns pontos e escolhe o mais distante do cursor
  const m = 12;
  const maxX = window.innerWidth - rect.width - m;
  const maxY = window.innerHeight - rect.height - m;
  let best = null;
  let bestDist = -1;
  for (let i = 0; i < 8; i++) {
    const x = m + Math.random() * Math.max(maxX - m, 0);
    const y = m + Math.random() * Math.max(maxY - m, 0);
    const d = Math.hypot(x + rect.width / 2 - px, y + rect.height / 2 - py);
    if (d > bestDist) { bestDist = d; best = { x, y }; }
  }
  b.style.left = `${best.x}px`;
  b.style.top = `${best.y}px`;

  if (Math.random() < 0.35 + k * 0.4) showToast(pick(["Ops! 🏃", "Quase! 😜", "Lento demais 🐢", "Tenta de novo 😏", "Nem vem! 🙅"]));
}

// Troca "Sim" e "Não" de lugar com animação FLIP (usa a propriedade
// "translate", que se soma ao "transform: scale" dos botões)
function swap() {
  if (performance.now() - state.lastDodge < 350) return;
  dodged();
  const btns = [el.yes, el.no];
  const before = btns.map((b) => b.getBoundingClientRect());
  el.actions.classList.toggle("is-swapped");
  btns.forEach((b, i) => {
    const after = b.getBoundingClientRect();
    b.style.transition = "none";
    b.style.translate = `${before[i].left - after.left}px ${before[i].top - after.top}px`;
  });
  requestAnimationFrame(() => requestAnimationFrame(() => {
    btns.forEach((b) => { b.style.transition = ""; b.style.translate = ""; });
  }));
  if (Math.random() < 0.5) showToast(pick(["Opa, trocamos de lugar 🔄", "Dança das cadeiras! 💃", "Cadê o \"não\"? 😇"]));
}

function melt() {
  const b = el.no;
  if (b.classList.contains("is-melting")) return;
  dodged();
  b.classList.add("is-melting");
  showToast(pick(["Derreteu de vergonha 🫠", "Virou poça 💧", "Não aguentou a pressão 🫠"]));
  clearTimeout(state.noTimeout);
  state.noTimeout = setTimeout(() => b.classList.remove("is-melting"), 1600);
}

function ghost(on) {
  const b = el.no;
  if (b.classList.contains("is-ghost") === on) return;
  if (on) { dodged(); showToast(pick(["Cadê o \"não\"? 👻", "Buuu! 👻", "Sumiu… 🌫️"])); }
  b.classList.toggle("is-ghost", on);
  b.textContent = on ? "👻" : "Não";
}

function turn(on) {
  el.no.classList.toggle("btn--turn", on);
  el.no.textContent = on ? "Sim 😇" : "Não";
}

// Estoura um "Não" (o real ou um falso) e cria outros enquanto houver estoque
function pop(b) {
  if (state.locked) return;
  burst(b, 5, ["🍦", "🍨", "💨"]);
  state.pops++;
  answerNo(pick(["Pop! 🍦", "Nasceram mais dois! 😱", "É igual a Hidra 🐉", "Tem \"não\" saindo pelo ladrão 🍨"]));
  if (b === el.no) b.style.visibility = "hidden";
  else b.remove();

  if (state.pops < 4) for (let i = 0; i < 2; i++) spawnDecoy();
  const left = document.querySelectorAll(".btn--decoy").length;
  if (left === 0) showToast("Acabou o estoque de \"não\" 🍦");
}

function spawnDecoy() {
  const d = document.createElement("button");
  d.type = "button";
  d.className = "btn btn--no btn--decoy";
  d.textContent = pick(["Não", "Não!", "Nãão", "Nop", "Jamais"]);
  d.style.left = `${12 + Math.random() * Math.max(window.innerWidth - 130, 0)}px`;
  d.style.top = `${12 + Math.random() * Math.max(window.innerHeight - 70, 0)}px`;
  d.addEventListener("click", () => pop(d));
  document.body.appendChild(d);
}

/* ---------- Eventos do "Não" ---------- */
document.addEventListener("pointermove", (e) => {
  const m = mode();
  if (state.locked || !m.near || e.pointerType === "touch") return;
  const r = el.no.getBoundingClientRect();
  const d = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2));
  m.near(e.clientX, e.clientY, d);
});

el.no.addEventListener("pointerdown", (e) => {
  state.lastPointer = e.pointerType;
  if (!state.locked) mode().press?.(e);
});
el.no.addEventListener("pointerenter", () => { if (!state.locked) mode().enter?.(); });
el.no.addEventListener("pointerleave", () => { if (!state.locked) mode().leave?.(); });
el.no.addEventListener("focus", () => {
  if (!state.locked && el.no.matches(":focus-visible")) mode().focus?.();
});
el.no.addEventListener("blur", () => { if (!state.locked) mode().blur?.(); });

el.no.addEventListener("click", () => {
  if (state.locked) return;
  // No toque, o click chega depois do pointerdown que disparou a esquiva: ignora
  if (state.lastPointer === "touch" && performance.now() - state.lastDodge < 500) return;
  const m = mode();
  if (m.click) m.click();
  else answerNo();
});

el.yes.addEventListener("click", () => answerYes());

window.addEventListener("resize", () => {
  if (el.no.classList.contains("is-fleeing")) {
    const r = el.no.getBoundingClientRect();
    const clamp = (v, max) => Math.max(12, Math.min(v, max - 12));
    el.no.style.left = `${clamp(r.left, window.innerWidth - r.width)}px`;
    el.no.style.top = `${clamp(r.top, window.innerHeight - r.height)}px`;
  }
  sizeCanvas();
});

/* ---------- Timer ---------- */
function startTimer(seconds) {
  el.timer.hidden = false;
  state.timerStart = performance.now();
  const total = seconds * 1000;

  const tick = (now) => {
    const left = Math.max(total - (now - state.timerStart), 0);
    el.timerBar.style.transform = `scaleX(${left / total})`;
    el.timerText.textContent = `${Math.ceil(left / 1000)}s`;
    el.timer.classList.toggle("is-urgent", left < 2000);
    mode().tick?.(left / total);
    if (left <= 0) {
      stopTimer();
      answerYes(current().timeoutMsg);
      return;
    }
    state.timerRaf = requestAnimationFrame(tick);
  };
  state.timerRaf = requestAnimationFrame(tick);
}

function stopTimer() {
  cancelAnimationFrame(state.timerRaf);
  el.timer.hidden = true;
  el.timer.classList.remove("is-urgent");
}

/* ---------- Reações ---------- */
let toastTimeout = 0;
function showToast(text) {
  el.toast.textContent = text;
  el.toast.classList.add("is-visible");
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => el.toast.classList.remove("is-visible"), 1800);
}

function burst(origin, count = 8, emojis = YES_EMOJIS) {
  if (reduceMotion) return;
  const r = origin.getBoundingClientRect();
  for (let i = 0; i < count; i++) {
    const s = document.createElement("span");
    s.className = "float-emoji";
    s.textContent = pick(emojis);
    s.style.left = `${r.left + r.width / 2 - 16}px`;
    s.style.top = `${r.top}px`;
    s.style.setProperty("--dx", `${(Math.random() - 0.5) * 220}px`);
    s.style.setProperty("--rot", `${(Math.random() - 0.5) * 90}deg`);
    s.style.animationDelay = `${i * 40}ms`;
    document.body.appendChild(s);
    s.addEventListener("animationend", () => s.remove());
  }
}

/* ---------- Final cinematográfico ---------- */
function showFinale() {
  const n = state.totalNo;
  el.finaleSub.textContent =
    n === 0
      ? "Nenhum \"não\" em 10 perguntas. Eu sabia. 😌"
      : `Você tentou dizer "não" ${n} ${n === 1 ? "vez" : "vezes"}. Nós dois sabemos que não colou. 😌`;
  el.finale.hidden = false;
  el.app.inert = el.no.inert = true; // o quiz por trás do overlay não recebe foco
  el.again.disabled = true;
  // Só habilita o botão quando ele aparecer (fim da animação, ~4,4s)
  setTimeout(() => {
    el.again.disabled = false;
    el.again.focus({ preventScroll: true });
  }, reduceMotion ? 0 : 4400);
  state.confettiTimeout = setTimeout(() => confetti(reduceMotion ? 40 : 220, 6000), reduceMotion ? 0 : 2200);
}

el.again.addEventListener("click", () => {
  clearTimeout(state.confettiTimeout);
  cancelAnimationFrame(confettiRaf);
  ctx.clearRect(0, 0, el.canvas.width, el.canvas.height);
  el.finale.hidden = true;
  el.app.inert = el.no.inert = false;
  Object.assign(state, { idx: 0, totalNo: 0 });
  render();
});

/* ---------- Confete em canvas (sem bibliotecas) ---------- */
const ctx = el.canvas.getContext("2d");
let confettiRaf = 0;

function sizeCanvas() {
  const dpr = window.devicePixelRatio || 1;
  el.canvas.width = window.innerWidth * dpr;
  el.canvas.height = window.innerHeight * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function confetti(count, duration) {
  cancelAnimationFrame(confettiRaf);
  sizeCanvas();
  const W = window.innerWidth;
  const H = window.innerHeight;
  const colors = ["#ff3d7f", "#ffd166", "#06d6a0", "#7b61ff", "#ffffff", "#ff8fab"];
  const parts = Array.from({ length: count }, () => ({
    x: Math.random() * W,
    y: -20 - Math.random() * H * 0.5,
    w: 6 + Math.random() * 6,
    h: 8 + Math.random() * 10,
    vx: (Math.random() - 0.5) * 3,
    vy: 2 + Math.random() * 3,
    rot: Math.random() * Math.PI,
    vr: (Math.random() - 0.5) * 0.2,
    color: pick(colors),
    heart: Math.random() < 0.2,
  }));
  const end = performance.now() + duration;

  const frame = (now) => {
    ctx.clearRect(0, 0, W, H);
    let alive = 0;
    for (const p of parts) {
      p.x += p.vx + Math.sin(p.y / 40);
      p.y += p.vy;
      p.rot += p.vr;
      // Enquanto durar, quem sai por baixo volta pelo topo
      if (p.y > H + 20 && now < end) { p.y = -20; p.x = Math.random() * W; }
      if (p.y <= H + 20) alive++;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      if (p.heart) {
        ctx.font = `${p.h + 8}px serif`;
        ctx.fillText("💖", -p.w, p.h / 2);
      } else {
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      }
      ctx.restore();
    }
    if (alive > 0) confettiRaf = requestAnimationFrame(frame);
    else ctx.clearRect(0, 0, W, H);
  };
  confettiRaf = requestAnimationFrame(frame);
}

/* ---------- Entrada: teclado x ponteiro, aba oculta ---------- */
document.addEventListener("keydown", (e) => { if (e.key === "Tab") state.keyboard = true; });
document.addEventListener("pointerdown", () => { state.keyboard = false; }, true);

document.addEventListener("visibilitychange", () => {
  if (document.hidden) state.hiddenAt = performance.now();
  else if (state.hiddenAt) {
    state.timerStart += performance.now() - state.hiddenAt; // desconta o tempo fora
    state.hiddenAt = 0;
  }
});

/* ---------- Início ---------- */
render();
