import * as db from "./supabase.js";
import { parseBulkQuestions } from "./bulk-questions.js";

function node(tag, text, className) {
  const result = document.createElement(tag);
  if (text != null) result.textContent = text;
  if (className) result.className = className;
  return result;
}

function action(text, handler, className = "pri") {
  const result = node("button", text, className);
  result.type = "button";
  result.addEventListener("click", handler);
  return result;
}

function field(label, type = "text", maxLength = 100) {
  const wrapper = node("label", label);
  const input = node("input");
  input.type = type;
  input.required = true;
  if (type !== "password") input.maxLength = maxLength;
  wrapper.append(input);
  return [wrapper, input];
}

function requireChange(result) {
  if (!Array.isArray(result) || result.length !== 1) {
    throw new Error("No se guardó el cambio. Comprueba tus permisos y vuelve a intentarlo.");
  }
}

async function refreshAfterChange(refresh) {
  try {
    await refresh();
  } catch (error) {
    throw new Error(`El cambio se guardó, pero no se pudo actualizar la lista. Comprueba el banco antes de repetirlo. ${error.message}`);
  }
}

export function openAdmin({ show, close, isActive }) {
  const status = node("p", "", "hint");
  status.setAttribute("role", "status");

  async function run(control, operation, statusTarget = status) {
    control.disabled = true;
    statusTarget.textContent = "Procesando...";
    try {
      const message = await operation();
      statusTarget.textContent = message || "";
    } catch (error) {
      statusTarget.textContent = error.message;
    } finally {
      control.disabled = false;
    }
  }

  function showLogin() {
    const form = node("form", null, "form");
    const [emailLabel, email] = field("Correo electrónico", "email", 254);
    const [passwordLabel, password] = field("Contraseña", "password");
    email.autocomplete = "username";
    password.autocomplete = "current-password";
    const submit = node("button", "Entrar", "pri");
    submit.type = "submit";
    form.append(emailLabel, passwordLabel, submit, action("Cancelar", close, "ghost"));
    form.addEventListener("submit", event => {
      event.preventDefault();
      run(submit, async () => {
        await db.login(email.value.trim(), password.value);
        password.value = "";
        if (!isActive(status)) return;
        await showBanks();
      });
    });
    show([node("div", "Administrar bancos", "qt"), status, form]);
  }

  async function showBanks() {
    const banks = await db.listBanks();
    if (!isActive(status)) return;
    const container = node("div", null, "admin-list");
    const form = node("form", null, "form");
    const [label, name] = field("Nombre del nuevo banco");
    const submit = node("button", "Crear banco", "pri");
    submit.type = "submit";
    form.append(label, submit);
    form.addEventListener("submit", event => {
      event.preventDefault();
      run(submit, async () => {
        requireChange(await db.createBank(name.value.trim()));
        await refreshAfterChange(showBanks);
      });
    });
    banks.forEach(bank => {
      const row = node("div", null, "admin-row");
      row.append(node("strong", bank.name), action("Editar", () => {
        run(row.lastChild, () => showQuestions(bank));
      }));
      container.append(row);
    });
    if (!banks.length) container.append(node("p", "Todavía no hay bancos compartidos.", "hint"));
    show([
      node("div", "Bancos compartidos", "qt"), status, container, form,
      action("Cerrar sesión", () => { db.logout(); close(); }, "ghost")
    ]);
  }

  async function showQuestions(bank) {
    const questions = await db.listQuestions(bank.id);
    if (!isActive(status)) return;
    const nameForm = node("form", null, "form");
    const [nameLabel, name] = field("Nombre del banco");
    name.value = bank.name;
    const rename = node("button", "Guardar nombre", "pri");
    rename.type = "submit";
    nameForm.append(nameLabel, rename);
    nameForm.addEventListener("submit", event => {
      event.preventDefault();
      run(rename, async () => {
        requireChange(await db.renameBank(bank.id, name.value.trim()));
        await refreshAfterChange(() => showQuestions({ ...bank, name: name.value.trim() }));
      });
    });

    const questionForm = node("form", null, "form");
    const [questionLabel, question] = field("Pregunta", "text", 1000);
    const [answerLabel, answer] = field("Respuesta", "text", 1000);
    const difficultyLabel = node("label", "Dificultad");
    const difficulty = node("select");
    for (const [value, text] of [["normal", "Normal"], ["hard", "Difícil"]]) {
      const option = node("option", text);
      option.value = value;
      difficulty.append(option);
    }
    difficultyLabel.append(difficulty);
    const submit = node("button", "Añadir pregunta", "pri");
    submit.type = "submit";
    let editing = null;
    const cancelEdit = action("Cancelar edición", () => {
      editing = null;
      questionForm.reset();
      submit.textContent = "Añadir pregunta";
      cancelEdit.hidden = true;
    }, "ghost");
    cancelEdit.hidden = true;
    questionForm.append(questionLabel, answerLabel, difficultyLabel, submit, cancelEdit);
    questionForm.addEventListener("submit", event => {
      event.preventDefault();
      run(submit, async () => {
        const values = { question: question.value.trim(), answer: answer.value.trim(), difficulty: difficulty.value };
        if (!values.question || !values.answer) throw new Error("La pregunta y la respuesta no pueden estar vacías.");
        requireChange(editing
          ? await db.updateQuestion(editing, values)
          : await db.createQuestion(bank.id, values));
        await refreshAfterChange(() => showQuestions(bank));
      });
    });
    const bulkDetails = node("details", null, "bulk");
    bulkDetails.append(node("summary", "Añadir varias preguntas a la vez"));
    const bulkForm = node("form", null, "form");
    const bulkLabel = node("label", "Una pregunta y su respuesta por línea, separadas por una coma");
    const bulkText = node("textarea");
    bulkText.required = true;
    bulkText.rows = 7;
    bulkText.placeholder = "¿Capital de Francia?, París\n¿Cuánto es 2 + 2?, 4";
    bulkLabel.append(bulkText);
    const bulkDifficultyLabel = node("label", "Dificultad para todas estas preguntas");
    const bulkDifficulty = difficulty.cloneNode(true);
    bulkDifficultyLabel.append(bulkDifficulty);
    const bulkSubmit = node("button", "Añadir todas", "pri");
    bulkSubmit.type = "submit";
    const bulkStatus = node("p", "", "hint");
    bulkStatus.setAttribute("role", "status");
    bulkForm.append(
      bulkLabel,
      node("p", 'Si la pregunta contiene comas, escríbela entre comillas: "Pregunta, con coma", Respuesta.', "hint"),
      bulkDifficultyLabel,
      bulkSubmit,
      bulkStatus
    );
    bulkForm.addEventListener("submit", event => {
      event.preventDefault();
      run(bulkSubmit, async () => {
        const entries = parseBulkQuestions(bulkText.value, bulkDifficulty.value);
        try {
          await db.createQuestions(bank.id, entries);
        } catch (error) {
          throw new Error(`No se pudo confirmar la importación. Comprueba el banco antes de volver a intentarlo. ${error.message}`);
        }
        bulkText.value = "";
        try {
          await showQuestions(bank);
        } catch (error) {
          throw new Error(`Las preguntas se guardaron, pero no se pudo actualizar la lista: ${error.message}`);
        }
        status.textContent = `Se añadieron ${entries.length} preguntas.`;
      }, bulkStatus);
    });
    bulkDetails.append(bulkForm);
    const container = node("div", null, "admin-list");
    questions.forEach(item => {
      const row = node("div", null, "admin-row");
      const details = node("div");
      details.append(
        node("strong", item.question),
        node("p", `${item.answer} · ${item.difficulty === "hard" ? "Difícil" : "Normal"}`, "hint")
      );
      const edit = action("Editar", () => {
        editing = item.id;
        question.value = item.question;
        answer.value = item.answer;
        difficulty.value = item.difficulty;
        submit.textContent = "Guardar pregunta";
        cancelEdit.hidden = false;
        question.focus();
      }, "ghost");
      const remove = action("Eliminar", () => {
        if (!window.confirm("¿Eliminar esta pregunta?")) return;
        run(remove, async () => {
          requireChange(await db.deleteQuestion(item.id));
          await refreshAfterChange(() => showQuestions(bank));
        });
      }, "ko");
      row.append(details, edit, remove);
      container.append(row);
    });
    const back = action("Volver a bancos", () => run(back, showBanks), "ghost");
    const removeBank = action("Eliminar banco", () => {
      if (!window.confirm("¿Eliminar este banco y todas sus preguntas?")) return;
      run(removeBank, async () => {
        requireChange(await db.deleteBank(bank.id));
        await refreshAfterChange(showBanks);
      });
    }, "ko");
    show([
      node("div", bank.name, "qt"), status, nameForm,
      node("p", `${questions.length} preguntas. Se necesitan al menos 5 para jugar.`, "hint"),
      bulkDetails, container, questionForm, back, removeBank
    ]);
  }

  showLogin();
}
