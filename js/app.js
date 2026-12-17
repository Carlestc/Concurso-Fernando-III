import { EV, COL } from "./data.js";
import { listBanks, listQuestions } from "./supabase.js";
import { openAdmin } from "./admin.js";
import {
  KEY,
  MAXE,
  clampQ,
  clampT,
  clampE,
  fresh,
  load,
  applyEvent,
  DEFAULT_QUESTIONS
} from "./game-engine.js";

const $ = id => document.getElementById(id);
let history = [];
let tick = null;

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // The game remains usable when storage is unavailable.
  }
}

let state = load(localStorage.getItem(KEY)) || fresh();

function snapshot() {
  history.push(JSON.stringify(state));
  if (history.length > 200) history.shift();
}

const teamsElement = $("teams");
const board = $("board");
const overlay = $("ov");
const box = $("box");

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function button(text, className, onClick, color) {
  const node = element("button", className, text);
  if (color) node.style.setProperty("--tc", color);
  node.addEventListener("click", onClick);
  return node;
}

function stopTimer() {
  if (tick) {
    clearInterval(tick);
    tick = null;
  }
}

function closeOverlay() {
  stopTimer();
  overlay.classList.remove("show");
}

function show(nodes) {
  box.replaceChildren(...nodes);
  overlay.classList.add("show");
  const focusTarget = box.querySelector("input,select,button");
  if (focusTarget) focusTarget.focus();
}

function timer(seconds) {
  seconds = Math.max(1, seconds);
  const wrapper = element("div", "timer");
  const number = element("div", "tnum", seconds + " s");
  const bar = element("div", "tbar");
  const fill = element("i");
  bar.append(fill);
  wrapper.append(number, bar);
  const started = Date.now();
  stopTimer();
  tick = setInterval(() => {
    const left = Math.max(0, seconds - (Date.now() - started) / 1000);
    fill.style.width = (left / seconds * 100) + "%";
    number.textContent = Math.ceil(left) + " s";
    wrapper.classList.toggle("warn", left <= 5 && left > 0);
    if (left <= 0) {
      stopTimer();
      wrapper.classList.add("out");
      number.textContent = "¡Se acabó el tiempo!";
    }
  }, 100);
  return wrapper;
}

function buildTeams() {
  teamsElement.replaceChildren();
  state.names.forEach((_, index) => {
    const team = document.createElement("div");
    team.className = "team";
    team.style.setProperty("--tc", COL[index]);
    team.innerHTML = '<input maxlength="24" aria-label="Nombre del equipo ' + (index + 1) +
      '"><div class="sc">0</div><div class="adj"><button data-d="-5">-5</button><button data-d="5">+5</button></div>';
    const input = team.querySelector("input");
    input.addEventListener("input", () => {
      state.names[index] = input.value.trim() || ("Equipo " + (index + 1));
      save();
      drawTurn();
    });
    input.addEventListener("blur", () => { input.value = state.names[index]; });
    team.querySelectorAll("[data-d]").forEach(adjustment => {
      adjustment.addEventListener("click", () => {
        snapshot();
        state.sc[index] += Number(adjustment.dataset.d);
        save();
        update([index]);
      });
    });
    teamsElement.append(team);
  });
}

function drawTurn() {
  $("turn").textContent = "Turno: " + state.names[state.turn];
}

function drawBoard() {
  board.innerHTML = state.tiles.map((tile, index) =>
    '<button class="tile' + (state.used[index] ? ' used" disabled' : '"') +
    ' data-i="' + index + '" aria-label="Casilla ' + (index + 1) + '">' +
    (index + 1) + "</button>"
  ).join("");
}

function update(changed = []) {
  if (teamsElement.children.length !== state.names.length) buildTeams();
  [...teamsElement.children].forEach((team, index) => {
    const score = team.querySelector(".sc");
    const input = team.querySelector("input");
    score.textContent = state.sc[index];
    if (document.activeElement !== input) input.value = state.names[index];
    team.classList.toggle("on", index === state.turn);
    if (changed.includes(index)) {
      score.classList.remove("bump");
      void score.offsetWidth;
      score.classList.add("bump");
    }
  });
  const questions = state.tiles.filter(tile => tile.t === "q").length;
  const hard = state.tiles.filter(tile => tile.t === "q" && state.questions[tile.i].difficulty === "hard").length;
  const events = state.tiles.length - questions;
  $("note").textContent = state.tiles.length + " casillas: " + questions +
    " preguntas (" + hard + " difíciles) y " + events + " eventos sorpresa escondidos.";
  drawTurn();
  drawBoard();
}

function newGame(names, nq, ne, tm, questions = state.questions, bank = state.bank) {
  snapshot();
  state = fresh(names, nq, ne, tm, questions, bank);
  save();
  closeOverlay();
  update();
}

function resolve(index, scoresAction) {
  snapshot();
  const before = [...state.sc];
  scoresAction();
  const changed = state.sc
    .map((score, team) => score !== before[team] ? team : -1)
    .filter(team => team >= 0);
  state.used[index] = true;
  state.turn = (state.turn + 1) % state.names.length;
  save();
  closeOverlay();
  update(changed);
  if (state.used.every(Boolean)) setTimeout(end, 700);
}

function openTile(index) {
  const tile = state.tiles[index];
  const currentTeam = state.turn;
  const head = element("p", "hint", "Casilla " + (index + 1) + " · turno de " + state.names[currentTeam]);

  if (tile.t === "q") {
    const question = state.questions[tile.i];
    const hard = question.difficulty === "hard";
    const points = hard ? 20 : 10;
    const half = points / 2;
    const answer = element("div", "ans", question.answer);
    answer.hidden = true;
    const row = element("div", "row");

    const rebound = () => {
      const reboundRow = element("div", "row");
      state.names.forEach((name, team) => {
        if (team !== currentTeam) {
          reboundRow.append(button(name + " +" + half, "tb",
            () => resolve(index, () => { state.sc[team] += half; }), COL[team]));
        }
      });
      reboundRow.append(button("Nadie", "ghost", () => resolve(index, () => {})));
      row.replaceChildren(
        element("p", "hint", "¿Rebote? Otro equipo puede contestar por " + half + " puntos:"),
        reboundRow
      );
    };

    row.append(button("Ver respuesta", "pri", () => {
      stopTimer();
      answer.hidden = false;
      row.replaceChildren(
        button("Acierta +" + points, "ok", () => resolve(index, () => { state.sc[currentTeam] += points; })),
        button("Falla", "ko", rebound)
      );
    }));
    show([
      head,
      element("span", "tag" + (hard ? " hard" : ""), hard ? "Difícil · 20 puntos" : "10 puntos"),
      element("div", "qt", question.question),
      ...(state.tm > 0 ? [timer(state.tm)] : []),
      answer,
      row
    ]);
  } else {
    const event = EV[tile.i];
    const row = element("div", "row");
    if (event.target) {
      state.names.forEach((name, team) => {
        if (team !== currentTeam) {
          row.append(button(name, "tb", () => resolve(index, () => {
            state.sc = applyEvent(state.sc, currentTeam, event, team);
          }), COL[team]));
        }
      });
    } else {
      row.append(button("Aplicar", "pri", () => resolve(index, () => {
        state.sc = applyEvent(state.sc, currentTeam, event);
      })));
    }
    show([
      head,
      element("span", "tag hard", "Evento sorpresa"),
      element("div", "big", event.s),
      element("div", "qt", event.n),
      element("p", "", event.d),
      row
    ]);
  }
}

function settings() {
  let currentNames = [...state.names];
  let selectedQuestions = DEFAULT_QUESTIONS;
  let selectionVersion = 0;
  let bankTouched = false;
  const bankSelect = element("select");
  bankSelect.setAttribute("aria-label", "Banco de preguntas");
  const builtin = element("option", null, "Informática (incluido)");
  builtin.value = "";
  bankSelect.append(builtin);
  const bankStatus = element("p", "hint", "Cargando bancos compartidos...");
  bankStatus.setAttribute("role", "status");
  const nq = element("input");
  nq.type = "number";
  nq.min = 5;
  nq.max = DEFAULT_QUESTIONS.length;
  nq.value = state.nq || DEFAULT_QUESTIONS.length;
  nq.inputMode = "numeric";

  const ne = element("input");
  ne.type = "number";
  ne.min = 0;
  ne.max = MAXE;
  ne.value = state.ne == null
    ? state.tiles.filter(tile => tile.t === "e").length
    : state.ne;
  ne.inputMode = "numeric";

  const tm = element("input");
  tm.type = "range";
  tm.min = 0;
  tm.max = 60;
  tm.step = 1;
  tm.value = state.tm || 0;

  const timeValue = element("span", "tval");
  const drawTime = () => {
    timeValue.textContent = Number(tm.value) ? tm.value + " segundos" : "sin tiempo";
  };
  tm.addEventListener("input", drawTime);
  drawTime();

  const numberOfTeams = element("select");
  for (let count = 2; count <= COL.length; count++) {
    const option = element("option", null, count + " equipos");
    option.value = count;
    numberOfTeams.append(option);
  }
  numberOfTeams.value = String(state.names.length);

  const names = element("div", "names");
  const drawNames = () => {
    const count = Number(numberOfTeams.value);
    while (currentNames.length < count) {
      currentNames.push("Equipo " + (currentNames.length + 1));
    }
    names.replaceChildren(...Array.from({ length: count }, (_, index) => {
      const input = element("input");
      input.value = currentNames[index];
      input.maxLength = 24;
      input.setAttribute("aria-label", "Nombre del equipo " + (index + 1));
      input.style.setProperty("--tc", COL[index]);
      input.addEventListener("input", () => { currentNames[index] = input.value; });
      return input;
    }));
  };
  numberOfTeams.addEventListener("change", drawNames);
  drawNames();

  const questionLabel = element("label", null, "Número de preguntas");
  questionLabel.append(nq);
  const eventLabel = element("label", null, "Número de eventos sorpresa (de 0 a " + MAXE + ")");
  eventLabel.append(ne);
  const timeLabel = element("label");
  const timeHeading = element("span", null, "Tiempo por pregunta: ");
  timeHeading.append(timeValue);
  timeLabel.append(timeHeading, tm);
  const teamLabel = element("label", null, "Número de equipos");
  teamLabel.append(numberOfTeams);
  const namesLabel = element("div");
  namesLabel.append(element("div", null, "Nombres de los equipos"), names);
  namesLabel.firstChild.style.cssText = "font-weight:600;margin-bottom:6px";

  const form = element("div", "form");
  const bankLabel = element("label", null, "Banco de preguntas");
  bankLabel.append(bankSelect);
  form.append(bankLabel, bankStatus, questionLabel, eventLabel, timeLabel, teamLabel, namesLabel);
  const row = element("div", "row");
  const start = button("Empezar partida", "pri", () => {
    if (selectedQuestions.length < 5) {
      bankStatus.textContent = "Este banco necesita al menos 5 preguntas para jugar.";
      return;
    }
    const count = Number(numberOfTeams.value);
    const cleanNames = currentNames.slice(0, count).map((name, index) =>
      name.trim() || "Equipo " + (index + 1)
    );
    const bank = bankSelect.value ? { id: bankSelect.value, name: bankSelect.selectedOptions[0].textContent } : null;
    newGame(cleanNames, clampQ(nq.value, selectedQuestions.length), clampE(ne.value), clampT(tm.value), selectedQuestions, bank);
  });
  row.append(
    start,
    button("Cancelar", "ghost", closeOverlay)
  );
  show([
    element("div", "qt", "Ajustes de la partida"),
    element("p", "hint", "Al empezar, los marcadores vuelven a cero y se barajan las casillas."),
    form,
    row
  ]);
  async function selectBank() {
    const version = ++selectionVersion;
    start.disabled = true;
    try {
      let questions;
      if (bankSelect.value) {
        bankStatus.textContent = "Cargando preguntas...";
        questions = await listQuestions(bankSelect.value);
      } else {
        questions = DEFAULT_QUESTIONS;
      }
      if (version !== selectionVersion) return;
      selectedQuestions = questions;
      nq.max = selectedQuestions.length;
      if (selectedQuestions.length >= 5) {
        nq.value = clampQ(nq.value, selectedQuestions.length);
        bankStatus.textContent = `${selectedQuestions.length} preguntas disponibles.`;
        start.disabled = false;
      } else {
        bankStatus.textContent = "Este banco necesita al menos 5 preguntas para jugar.";
      }
    } catch (error) {
      if (version === selectionVersion) bankStatus.textContent = error.message;
    }
  }
  bankSelect.addEventListener("change", () => {
    bankTouched = true;
    selectBank();
  });
  listBanks().then(banks => {
    banks.forEach(bank => {
      const option = element("option", null, bank.name);
      option.value = bank.id;
      bankSelect.append(option);
    });
    if (!bankTouched && state.bank && banks.some(bank => bank.id === state.bank.id)) {
      bankSelect.value = state.bank.id;
      selectBank();
    } else if (!bankTouched) {
      bankStatus.textContent = `${DEFAULT_QUESTIONS.length} preguntas disponibles.`;
    }
  }).catch(error => {
    if (!bankTouched) bankStatus.textContent = `Bancos compartidos no disponibles: ${error.message} Puedes jugar con el banco incluido.`;
  });
}

function end() {
  if (!state.used.every(Boolean)) return;
  const maximum = Math.max(...state.sc);
  const winners = state.names.filter((name, index) => state.sc[index] === maximum);
  const row = element("div", "row");
  row.append(
    button("Nueva partida", "pri", () => newGame(state.names, state.nq, state.ne, state.tm)),
    button("Ver marcador", "ghost", closeOverlay)
  );
  show([
    element("span", "tag", "Fin de la partida"),
    element("div", "qt", winners.length > 1
      ? "Empate entre " + winners.join(" y ")
      : "¡Gana " + winners[0] + "!"),
    element("p", "", maximum + " puntos"),
    row
  ]);
}

board.addEventListener("click", event => {
  const tile = event.target.closest(".tile");
  if (tile && !tile.disabled) openTile(Number(tile.dataset.i));
});

$("undo").addEventListener("click", () => {
  if (!history.length) return;
  const names = state.names;
  state = load(history.pop());
  if (state.names.length === names.length) state.names = [...names];
  save();
  closeOverlay();
  update();
});

$("cfg").addEventListener("click", settings);
$("admin").addEventListener("click", () => openAdmin({ show, close: closeOverlay }));
$("new").addEventListener("click", () => {
  const row = element("div", "row");
  row.append(
    button("Sí, empezar de nuevo", "ko",
      () => newGame(state.names, state.nq, state.ne, state.tm)),
    button("Cancelar", "ghost", closeOverlay)
  );
  show([
    element("div", "qt", "¿Empezar una partida nueva?"),
    element("p", "hint", "Los marcadores vuelven a cero y se barajan las casillas."),
    row
  ]);
});

document.addEventListener("keydown", event => {
  if (event.key === "Escape") closeOverlay();
});

update();
if (!load(localStorage.getItem(KEY))) settings();
