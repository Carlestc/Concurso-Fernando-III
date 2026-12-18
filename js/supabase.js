const URL = "https://mpwkxfmtycmopquovsni.supabase.co";
const KEY = "sb_publishable_m2dJfAUqia6Nhjk6HLxEqw_rNNiKeU-";
let accessToken = null;

async function request(path, { method = "GET", body, authenticated = false, representation = false } = {}) {
  const headers = { apikey: KEY };
  if (authenticated) headers.Authorization = `Bearer ${accessToken}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (representation) headers.Prefer = "return=representation";
  if (authenticated && !accessToken) throw new Error("Inicia sesión como administrador.");
  let response;
  try {
    response = await fetch(URL + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new Error("No se pudo conectar con Supabase. Comprueba tu conexión.");
  }
  const text = await response.text();
  let data;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    throw new Error("Supabase devolvió una respuesta inesperada.");
  }
  if (!response.ok) {
    throw new Error(data?.msg || data?.message || data?.error_description || `Error de Supabase (${response.status}).`);
  }
  return data;
}

async function list(path) {
  const results = [];
  for (let offset = 0; ; offset += 1000) {
    const page = await request(`${path}&limit=1000&offset=${offset}`);
    if (!Array.isArray(page)) throw new Error("Supabase devolvió una lista inesperada.");
    results.push(...page);
    if (page.length < 1000) return results;
  }
}

export async function login(email, password) {
  const session = await request("/auth/v1/token?grant_type=password", {
    method: "POST", body: { email, password }
  });
  accessToken = session.access_token;
  try {
    const admins = await request("/rest/v1/game_admins?select=user_id", { authenticated: true });
    if (!admins.length) throw new Error("Esta cuenta no tiene permisos de administración.");
  } catch (error) {
    accessToken = null;
    throw error;
  }
}

export function logout() {
  accessToken = null;
}

export function listBanks() {
  return list("/rest/v1/question_banks?select=id,name&order=name.asc,id.asc");
}

export function listQuestions(bankId) {
  return list(`/rest/v1/questions?select=id,question,answer,difficulty&bank_id=eq.${encodeURIComponent(bankId)}&order=created_at.asc,id.asc`);
}

export function createBank(name) {
  return request("/rest/v1/question_banks", {
    method: "POST", body: { name }, authenticated: true, representation: true
  });
}

export function renameBank(id, name) {
  return request(`/rest/v1/question_banks?id=eq.${encodeURIComponent(id)}`, {
    method: "PATCH", body: { name }, authenticated: true, representation: true
  });
}

export function deleteBank(id) {
  return request(`/rest/v1/question_banks?id=eq.${encodeURIComponent(id)}`, {
    method: "DELETE", authenticated: true, representation: true
  });
}

export function createQuestion(bankId, question) {
  return request("/rest/v1/questions", {
    method: "POST", body: { ...question, bank_id: bankId }, authenticated: true, representation: true
  });
}

export function createQuestions(bankId, questions) {
  return request("/rest/v1/questions", {
    method: "POST",
    body: questions.map(question => ({ ...question, bank_id: bankId })),
    authenticated: true
  });
}

export function updateQuestion(id, question) {
  return request(`/rest/v1/questions?id=eq.${encodeURIComponent(id)}`, {
    method: "PATCH", body: question, authenticated: true, representation: true
  });
}

export function deleteQuestion(id) {
  return request(`/rest/v1/questions?id=eq.${encodeURIComponent(id)}`, {
    method: "DELETE", authenticated: true, representation: true
  });
}
