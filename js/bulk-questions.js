function quotedField(text, line) {
  let value = "";
  for (let i = 1; i < text.length; i++) {
    if (text[i] !== '"') {
      value += text[i];
    } else if (text[i + 1] === '"') {
      value += '"';
      i++;
    } else {
      return { value, rest: text.slice(i + 1).trimStart() };
    }
  }
  throw new Error(`Línea ${line}: faltan las comillas de cierre.`);
}

export function parseBulkQuestions(text, difficulty) {
  if (!["normal", "hard"].includes(difficulty)) throw new Error("Selecciona una dificultad válida.");
  const questions = [];
  text.split(/\r\n|\n|\r/).forEach((raw, index) => {
    const line = raw.trim();
    if (!line) return;
    const number = index + 1;
    let question;
    let answerText;
    if (line.startsWith('"')) {
      const parsed = quotedField(line, number);
      if (!parsed.rest.startsWith(",")) throw new Error(`Línea ${number}: falta la coma entre pregunta y respuesta.`);
      question = parsed.value.trim();
      answerText = parsed.rest.slice(1).trim();
    } else {
      const separator = line.indexOf(",");
      if (separator === -1) throw new Error(`Línea ${number}: falta la coma entre pregunta y respuesta.`);
      question = line.slice(0, separator).trim();
      answerText = line.slice(separator + 1).trim();
    }
    let answer = answerText;
    if (answerText.startsWith('"')) {
      const parsed = quotedField(answerText, number);
      if (parsed.rest) throw new Error(`Línea ${number}: hay texto después de la respuesta entre comillas.`);
      answer = parsed.value.trim();
    }
    if (!question || !answer) throw new Error(`Línea ${number}: la pregunta y la respuesta son obligatorias.`);
    if (question.length > 1000 || answer.length > 1000) {
      throw new Error(`Línea ${number}: la pregunta y la respuesta no pueden superar 1000 caracteres.`);
    }
    questions.push({ question, answer, difficulty });
  });
  if (!questions.length) throw new Error("Escribe al menos una pregunta y su respuesta.");
  return questions;
}
