import test from "node:test";
import assert from "node:assert/strict";

import { Q, EV, H } from "../js/data.js";
import {
  KEY,
  MAXE,
  applyEvent,
  clampE,
  clampQ,
  clampT,
  counts,
  fresh,
  load,
  shuffle
} from "../js/game-engine.js";

test("shuffle preserves all elements", () => {
  const input = [1, 2, 3, 4, 5];
  const result = shuffle(input);
  assert.deepEqual([...result].sort((a, b) => a - b), input);
  assert.notEqual(result, input);
});

test("configuration limits are enforced", () => {
  assert.equal(clampQ("4"), 5);
  assert.equal(clampQ("100"), 50);
  assert.equal(clampT("-1"), 0);
  assert.equal(clampT("61"), 60);
  assert.equal(clampE("31"), 30);
  assert.equal(clampE("-2"), 0);
});

test("counts allocate a quarter of questions as difficult", () => {
  const result = counts(20);
  assert.deepEqual(result, { normal: 15, hard: 5 });
  assert.equal(result.normal + result.hard, 20);
});

test("fresh creates a complete and valid game", () => {
  const game = fresh(["A", "B", "C"], 20, 5, 30);
  assert.equal(game.names.length, 3);
  assert.deepEqual(game.sc, [0, 0, 0]);
  assert.equal(game.turn, 0);
  assert.equal(game.tiles.length, 25);
  assert.equal(game.used.length, 25);
  assert.ok(game.tiles.every(tile => tile.t === "q" || tile.t === "e"));

  const questions = game.tiles.filter(tile => tile.t === "q");
  const hard = questions.filter(tile => tile.i >= H);
  assert.equal(questions.length, 20);
  assert.equal(hard.length, 5);
});

test("load accepts valid state and rejects corrupt state", () => {
  const game = fresh(["A", "B"], 5, 0, 0);
  assert.deepEqual(load(JSON.stringify(game)), game);
  assert.equal(load("{bad json"), null);
  assert.equal(load({ names: ["A"], sc: [0], tiles: [], used: [], turn: 0 }), null);
});

test("data and event constants stay within supported limits", () => {
  assert.equal(Q.length, 50);
  assert.equal(EV.length, 12);
  assert.equal(MAXE, 30);
  assert.equal(KEY, "bz-info-4eso-v2");
});

test("points, reset, double and half events update the right team", () => {
  const points = EV[0];
  assert.deepEqual(applyEvent([10, 20], 0, points), [25, 20]);

  const reset = EV[3];
  assert.deepEqual(applyEvent([10, 20], 1, reset), [10, 0]);

  const double = EV[4];
  assert.deepEqual(applyEvent([10, 20], 1, double), [10, 40]);

  const half = EV[5];
  assert.deepEqual(applyEvent([10, 21], 1, half), [10, 11]);
});

test("target events transfer or swap scores", () => {
  const steal = EV[9];
  assert.deepEqual(applyEvent([20, 30], 0, steal, 1), [35, 15]);

  const swap = EV[10];
  assert.deepEqual(applyEvent([20, 30], 0, swap, 1), [30, 20]);

  const gift = EV[11];
  assert.deepEqual(applyEvent([20, 30], 0, gift, 1), [10, 40]);
});

test("custom banks support any difficulty mix and persist their questions", () => {
  const questions = Array.from({ length: 7 }, (_, i) => ({
    question: `Pregunta ${i}`,
    answer: `Respuesta ${i}`,
    difficulty: i < 6 ? "hard" : "normal"
  }));
  const bank = { id: "bank-id", name: "Historia" };
  const game = fresh(["A", "B"], 7, 0, 0, questions, bank);
  assert.equal(game.tiles.length, 7);
  assert.equal(new Set(game.tiles.map(tile => tile.i)).size, 7);
  questions[0].question = "Modificada";
  assert.equal(game.questions[0].question, "Pregunta 0");
  assert.deepEqual(load(JSON.stringify(game)).bank, bank);
  assert.throws(() => fresh(["A", "B"], 5, 0, 0, questions.slice(0, 4)), /al menos 5/);
});

test("legacy saves restore the included questions", () => {
  const game = fresh(["A", "B"], 5, 0, 0);
  delete game.questions;
  delete game.bank;
  const restored = load(JSON.stringify(game));
  assert.equal(restored.questions.length, 50);
  assert.equal(restored.bank, null);
});
