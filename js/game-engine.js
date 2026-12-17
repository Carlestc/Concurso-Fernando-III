import { Q, H, EV } from "./data.js";

export const KEY = "bz-info-4eso-v2";
export const MAXE = 30;
export const DEFAULT_QUESTIONS = Q.map(([question, answer], i) => ({
  question, answer, difficulty: i >= H ? "hard" : "normal"
}));

export function shuffle(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function clampQ(value, total = Q.length) {
  return Math.max(5, Math.min(total, Math.round(Number(value)) || total));
}

export function clampT(value) {
  const number = Math.round(Number(value));
  return Number.isFinite(number) ? Math.max(0, Math.min(60, number)) : 0;
}

export function clampE(value) {
  const number = Math.round(Number(value));
  return Number.isFinite(number) ? Math.max(0, Math.min(MAXE, number)) : 12;
}

export function counts(nq, availableNormal = H, availableHard = Q.length - H) {
  let hard = Math.min(availableHard, Math.round(nq * 0.25));
  let normal = nq - hard;
  if (normal > availableNormal) {
    normal = availableNormal;
    hard = nq - normal;
  }
  return { normal, hard };
}

export function fresh(names, nq, ne, tm, questions = DEFAULT_QUESTIONS, bank = null) {
  if (questions.length < 5) throw new Error("El banco necesita al menos 5 preguntas.");
  names = names || ["Equipo 1", "Equipo 2", "Equipo 3", "Equipo 4"];
  nq = clampQ(nq || questions.length, questions.length);
  ne = clampE(ne == null ? 12 : ne);
  tm = clampT(tm);
  const normalIndexes = questions.flatMap((q, i) => q.difficulty === "normal" ? [i] : []);
  const hardIndexes = questions.flatMap((q, i) => q.difficulty === "hard" ? [i] : []);
  const { normal, hard } = counts(nq, normalIndexes.length, hardIndexes.length);
  const questionTiles = [
    ...shuffle(normalIndexes).slice(0, normal).map(i => ({ t:"q", i })),
    ...shuffle(hardIndexes).slice(0, hard).map(i => ({ t:"q", i }))
  ];
  let events = [];
  while (events.length < ne) {
    events = events.concat(shuffle(EV.map((_, i) => i)));
  }
  events = events.slice(0, ne).map(i => ({ t:"e", i }));
  const tiles = shuffle([...questionTiles, ...events]);
  return {
    names: [...names],
    sc: names.map(() => 0),
    turn: 0,
    nq,
    ne,
    tm,
    tiles,
    questions: questions.map(({ question, answer, difficulty }) => ({ question, answer, difficulty })),
    bank,
    used: tiles.map(() => false)
  };
}

export function load(raw) {
  try {
    const value = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (value && !value.questions) {
      value.questions = DEFAULT_QUESTIONS;
      value.bank = null;
    }
    if (
      value &&
      Array.isArray(value.tiles) &&
      Array.isArray(value.names) &&
      Array.isArray(value.sc) &&
      Array.isArray(value.used) &&
      Array.isArray(value.questions) &&
      value.questions.length >= 5 &&
      value.questions.every(q => q && typeof q.question === "string" &&
        typeof q.answer === "string" && ["normal", "hard"].includes(q.difficulty)) &&
      value.names.length >= 2 &&
      value.names.length <= 6 &&
      value.sc.length === value.names.length &&
      value.used.length === value.tiles.length &&
      value.tiles.every(tile => tile &&
        (tile.t === "q" ? Number.isInteger(tile.i) && tile.i >= 0 && tile.i < value.questions.length
                        : tile.t === "e" && Number.isInteger(tile.i) && tile.i >= 0 && tile.i < EV.length)) &&
      Number.isInteger(value.turn) &&
      value.turn >= 0 &&
      value.turn < value.names.length
    ) {
      return value;
    }
  } catch {
    return null;
  }
  return null;
}

export function applyEvent(scores, currentTeam, event, targetTeam) {
  const result = [...scores];
  switch (event.kind) {
    case "points":
      result[currentTeam] += event.amount;
      break;
    case "reset":
      result[currentTeam] = 0;
      break;
    case "double":
      if (result[currentTeam] > 0) result[currentTeam] *= 2;
      break;
    case "half":
      if (result[currentTeam] > 0) result[currentTeam] = Math.round(result[currentTeam] / 2);
      break;
    case "bomb":
      result.forEach((_, i) => { if (i !== currentTeam) result[i] -= 10; });
      break;
    case "revolution":
      result.unshift(result.pop());
      break;
    case "robinHood": {
      const highest = result.indexOf(Math.max(...result));
      const lowest = result.indexOf(Math.min(...result));
      if (highest !== lowest) {
        result[highest] -= 15;
        result[lowest] += 15;
      }
      break;
    }
    case "steal":
      result[targetTeam] -= 15;
      result[currentTeam] += 15;
      break;
    case "swap":
      [result[currentTeam], result[targetTeam]] = [result[targetTeam], result[currentTeam]];
      break;
    case "gift":
      result[currentTeam] -= 10;
      result[targetTeam] += 10;
      break;
  }
  return result;
}
