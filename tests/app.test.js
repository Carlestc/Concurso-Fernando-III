import test from "node:test";
import assert from "node:assert/strict";
import { fresh, KEY } from "../js/game-engine.js";

class Element {
  constructor(tag = "div") {
    this.tagName = tag;
    this.children = [];
    this.listeners = {};
    this.style = { setProperty() {} };
    this.classList = { add() {}, remove() {}, toggle() {} };
    this.dataset = {};
    this.value = "";
    this.hidden = false;
    this._text = "";
  }
  set textContent(value) { this._text = value; this.children = []; }
  get textContent() { return this._text + this.children.map(child => child.textContent).join(""); }
  set innerHTML(value) {
    this.children = [];
    if (value.includes('class="sc"')) {
      const input = new Element("input");
      const score = new Element("div");
      score.className = "sc";
      const adjustments = new Element("div");
      for (const delta of [-5, 5]) {
        const button = new Element("button");
        button.dataset.d = String(delta);
        adjustments.append(button);
      }
      this.append(input, score, adjustments);
    }
  }
  append(...children) { this.children.push(...children); }
  replaceChildren(...children) { this.children = []; this._text = ""; this.append(...children); }
  setAttribute(name, value) { this[name] = value; }
  addEventListener(type, callback) { this.listeners[type] = callback; }
  click() { this.listeners.click?.({ target: this }); }
  focus() {}
  querySelector(selector) {
    return this.querySelectorAll(selector)[0] || null;
  }
  querySelectorAll(selector) {
    const matches = child => selector === "input,select,button"
      ? ["input", "select", "button"].includes(child.tagName)
      : selector === "[data-d]" ? child.dataset.d !== undefined
      : selector.startsWith(".") ? child.className?.split(" ").includes(selector.slice(1))
      : child.tagName === selector;
    return this.children.flatMap(child => [
      ...(matches(child) ? [child] : []),
      ...child.querySelectorAll(selector)
    ]);
  }
  get options() { return this.children; }
  get selectedOptions() { return this.children.filter(child => child.value === this.value); }
  get firstChild() { return this.children[0]; }
}

test("new game settings and hidden-answer rebound flow", async t => {
  const ids = Object.fromEntries(["teams", "board", "ov", "box", "turn", "note", "undo", "cfg", "admin", "new"]
    .map(id => [id, new Element()]));
  const questions = Array.from({ length: 5 }, (_, i) => ({
    question: `Pregunta ${i}`, answer: `Respuesta ${i}`, difficulty: "normal"
  }));
  const state = fresh(["Rojo", "Azul"], 5, 0, 0, questions, { id: "bank-id", name: "Historia" });
  state.tiles = questions.map((_, i) => ({ t: "q", i }));
  const store = new Map([[KEY, JSON.stringify(state)]]);
  const original = { document: globalThis.document, localStorage: globalThis.localStorage, fetch: globalThis.fetch };
  t.after(() => Object.assign(globalThis, original));
  globalThis.document = {
    getElementById: id => ids[id],
    createElement: tag => new Element(tag),
    addEventListener() {},
    activeElement: null
  };
  globalThis.localStorage = { getItem: key => store.get(key) || null, setItem: (key, value) => store.set(key, value) };
  globalThis.fetch = async () => new Response("[]");
  await import("../js/app.js");
  const findButton = text => {
    const button = ids.box.querySelectorAll("button").find(item => item.textContent === text);
    assert.ok(button, `Button not found: ${text}`);
    return button;
  };
  const openTile = index => ids.board.listeners.click({
    target: { closest: () => ({ disabled: false, dataset: { i: String(index) } }) }
  });
  const stored = () => JSON.parse(store.get(KEY));

  ids.new.click();
  assert.match(ids.box.textContent, /Ajustes de la partida/);
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.match(ids.box.textContent, /No hay bancos disponibles/);
  assert.equal(findButton("Empezar partida").disabled, true);
  findButton("Cancelar").click();
  assert.deepEqual(stored().sc, [0, 0]);

  openTile(0);
  assert.equal(ids.box.querySelector(".ans").hidden, true);
  findButton("Falla").click();
  assert.equal(ids.box.querySelector(".ans").hidden, true);
  findButton("Azul +5").click();
  assert.equal(ids.box.querySelector(".ans").hidden, false);
  assert.deepEqual(stored().sc, [0, 0]);
  findButton("Continuar").click();
  assert.deepEqual(stored().sc, [0, 5]);
  assert.equal(stored().turn, 1);
  ids.undo.click();
  assert.deepEqual(stored().sc, [0, 0]);
  assert.equal(stored().used[0], false);

  openTile(0);
  findButton("Acierta +10").click();
  assert.equal(ids.box.querySelector(".ans").hidden, false);
  findButton("Continuar").click();
  assert.deepEqual(stored().sc, [10, 0]);
  openTile(1);
  findButton("Falla").click();
  findButton("Nadie").click();
  assert.equal(ids.box.querySelector(".ans").hidden, false);
  findButton("Continuar").click();
  assert.deepEqual(stored().sc, [10, 0]);

  for (const index of [2, 3, 4]) {
    openTile(index);
    findButton("Falla").click();
    findButton("Nadie").click();
    findButton("Continuar").click();
  }
  ids.new.click();
  await new Promise(resolve => setTimeout(resolve, 750));
  assert.match(ids.box.textContent, /Ajustes de la partida/);
  findButton("Cancelar").click();
  await import("../js/app.js?finished");
  assert.match(ids.box.textContent, /Fin de la partida/);
  findButton("Nueva partida").click();
  assert.match(ids.box.textContent, /Ajustes de la partida/);
  findButton("Cancelar").click();
  assert.deepEqual(stored().sc, [10, 0]);
  assert.ok(stored().used.every(Boolean));

  globalThis.fetch = async url => new Response(JSON.stringify(
    url.includes("/question_banks") ? [{ id: "bank-id", name: "Historia" }] : questions
  ));
  ids.new.click();
  await new Promise(resolve => setTimeout(resolve, 0));
  const teamName = ids.box.querySelectorAll("input").find(input => input["aria-label"] === "Nombre del equipo 1");
  teamName.value = "Nuevo nombre";
  teamName.listeners.input();
  findButton("Empezar partida").click();
  assert.equal(stored().names[0], "Nuevo nombre");
  ids.undo.click();
  assert.equal(stored().names[0], "Rojo");
  assert.ok(stored().used.every(Boolean));
});

test("starting without a saved game requires a shared bank", async t => {
  const ids = Object.fromEntries(["teams", "board", "ov", "box", "turn", "note", "undo", "cfg", "admin", "new"]
    .map(id => [id, new Element()]));
  const store = new Map();
  const original = { document: globalThis.document, localStorage: globalThis.localStorage, fetch: globalThis.fetch };
  t.after(() => Object.assign(globalThis, original));
  globalThis.document = {
    getElementById: id => ids[id],
    createElement: tag => new Element(tag),
    addEventListener() {},
    activeElement: null
  };
  globalThis.localStorage = { getItem: key => store.get(key) || null, setItem: (key, value) => store.set(key, value) };
  const questions = Array.from({ length: 5 }, (_, i) => ({
    question: `Pregunta ${i}`, answer: `Respuesta ${i}`, difficulty: "normal"
  }));
  let banks = [];
  globalThis.fetch = async url => new Response(JSON.stringify(
    url.includes("/question_banks") ? banks : questions
  ));
  await import("../js/app.js?empty");
  await new Promise(resolve => setTimeout(resolve, 0));
  const button = text => ids.box.querySelectorAll("button").find(item => item.textContent === text);
  assert.match(ids.box.textContent, /No hay bancos disponibles/);
  assert.equal(button("Empezar partida").disabled, true);
  assert.equal(store.has(KEY), false);

  const successfulFetch = globalThis.fetch;
  globalThis.fetch = async () => { throw new TypeError("network"); };
  ids.new.click();
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.match(ids.box.textContent, /Bancos compartidos no disponibles/);
  assert.equal(button("Empezar partida").disabled, true);
  globalThis.fetch = successfulFetch;

  banks = [{ id: "shared-id", name: "Banco compartido" }];
  ids.new.click();
  await new Promise(resolve => setTimeout(resolve, 0));
  const select = ids.box.querySelector("select");
  select.value = "shared-id";
  select.listeners.change();
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(button("Empezar partida").disabled, false);
  button("Empezar partida").click();
  const game = JSON.parse(store.get(KEY));
  assert.equal(game.bank.id, "shared-id");
  assert.equal(game.questions.length, 5);
});

test("storage errors are visible and do not prevent playing", async t => {
  const ids = Object.fromEntries(["teams", "board", "ov", "box", "turn", "note", "undo", "cfg", "admin", "new", "storage-warning"]
    .map(id => [id, new Element()]));
  const original = { document: globalThis.document, localStorage: globalThis.localStorage, fetch: globalThis.fetch };
  t.after(() => Object.assign(globalThis, original));
  globalThis.document = {
    getElementById: id => ids[id],
    createElement: tag => new Element(tag),
    addEventListener() {},
    activeElement: null
  };
  globalThis.localStorage = {
    getItem() { throw new Error("blocked"); },
    setItem() { throw new Error("blocked"); }
  };
  const questions = Array.from({ length: 5 }, (_, i) => ({
    question: `Pregunta ${i}`, answer: `Respuesta ${i}`, difficulty: "normal"
  }));
  globalThis.fetch = async url => new Response(JSON.stringify(
    url.includes("/question_banks") ? [{ id: "bank-id", name: "Prueba" }] : questions
  ));
  await import("../js/app.js?storage-error");
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(ids["storage-warning"].hidden, false);
  assert.match(ids["storage-warning"].textContent, /No se puede guardar/);
  const select = ids.box.querySelector("select");
  select.value = "bank-id";
  select.listeners.change();
  await new Promise(resolve => setTimeout(resolve, 0));
  const start = ids.box.querySelectorAll("button").find(button => button.textContent === "Empezar partida");
  assert.equal(start.disabled, false);
  start.click();
  assert.match(ids.turn.textContent, /Turno:/);
  assert.equal(ids["storage-warning"].hidden, false);
});
