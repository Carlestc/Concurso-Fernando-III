import test from "node:test";
import assert from "node:assert/strict";
import { parseBulkQuestions } from "../js/bulk-questions.js";

test("parses multiple lines and keeps commas in answers", () => {
  assert.deepEqual(parseBulkQuestions("¿Capital de Francia?, París\r\n\nSistemas, Linux, Windows y macOS", "normal"), [
    { question: "¿Capital de Francia?", answer: "París", difficulty: "normal" },
    { question: "Sistemas", answer: "Linux, Windows y macOS", difficulty: "normal" }
  ]);
});

test("supports quoted commas and escaped quotes", () => {
  assert.deepEqual(parseBulkQuestions('"¿Qué significa ""CPU"", en español?", "Unidad central, de procesamiento"', "hard"), [
    { question: '¿Qué significa "CPU", en español?', answer: "Unidad central, de procesamiento", difficulty: "hard" }
  ]);
});

test("reports the exact invalid line instead of accepting a partial batch", () => {
  assert.throws(() => parseBulkQuestions("Correcta, Respuesta\nFalta coma", "normal"), /Línea 2.*falta la coma/);
  assert.throws(() => parseBulkQuestions("Pregunta, ", "normal"), /Línea 1.*obligatorias/);
  assert.throws(() => parseBulkQuestions('"Pregunta, Respuesta', "normal"), /Línea 1.*comillas de cierre/);
  assert.throws(() => parseBulkQuestions("Pregunta, Respuesta", "other"), /dificultad válida/);
  assert.throws(() => parseBulkQuestions("  \n", "normal"), /al menos una/);
});
