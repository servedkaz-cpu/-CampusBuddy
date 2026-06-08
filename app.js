
const API_BASE = "";
let currentUser = { id: "u_student_1", name: "Артём Кузнецов", role: "student" };
let isLoggedIn = false;
let currentRequestId = null;
let historyStack = ["landing"];
let requestsCache = [];
let faqCache = [];

const defaultFaqArticles = [
  { id: "faq_default_1", category: "Справки и документы", question: "Какие документы нужны для справки?", answer: "Обычно нужен паспорт, студенческий билет и заявление. Точный список уточняйте у куратора.", created_by: "system", is_default: true },
  { id: "faq_default_2", category: "Общежитие", question: "Куда обращаться по общежитию?", answer: "Сначала проверьте инструкцию института, затем обратитесь к куратору или в деканат.", created_by: "system", is_default: true },
  { id: "faq_default_3", category: "Другое", question: "Что делать, если не нашел ответ?", answer: "Создайте заявку, и наставник поможет разобраться.", created_by: "system", is_default: true }
];

async function api(path, options = {}) {
  const response = await fetch(API_BASE + path, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options
  });
  if (!response.ok) {
    let message = "Ошибка API";
    try { const data = await response.json(); message = data.message || message; } catch (_) {}
    throw new Error(message);
  }
  return response.json();
}

async function loadRequests() { requestsCache = await api("/api/requests"); return requestsCache; }
async function loadFaq() { faqCache = [...defaultFaqArticles, ...(await api("/api/faq"))]; return faqCache; }
function getRequests() { return requestsCache; }
function getFaqArticles() { return faqCache.length ? faqCache : defaultFaqArticles; }
function getCustomFaqArticles() { return getFaqArticles().filter(item => !item.is_default); }

function statusClass(status) { return status === "in_progress" ? "in_progress" : status === "completed" ? "completed" : ""; }
function statusText(status) { return { created: "создана", in_progress: "в работе", completed: "выполнена", cancelled: "отменена" }[status] || status; }

function updateAuthNav() {
  const roleBtn = document.getElementById("roleNavBtn");
  const logoutBtn = document.getElementById("logoutBtn");
  if (isLoggedIn) { roleBtn.textContent = "Сменить аккаунт"; logoutBtn.classList.remove("hidden"); }
  else { roleBtn.textContent = "Вход"; logoutBtn.classList.add("hidden"); }
}

function logout() {
  isLoggedIn = false;
  currentUser = { id: null, name: "", role: "guest" };
  currentRequestId = null;
  historyStack = ["landing"];
  updateAuthNav();
  showScreen("landing", false);
}

function toggleTitleField() {
  const category = document.getElementById("category").value;
  const titleField = document.getElementById("titleField");
  const titleInput = document.getElementById("title");
  if (category === "Другое") { titleField.classList.remove("hidden"); titleInput.required = true; }
  else { titleField.classList.add("hidden"); titleInput.required = false; titleInput.value = ""; }
}

async function showScreen(id, push = true) {
  if (id === "create" && (!isLoggedIn || currentUser.role !== "student")) id = isLoggedIn ? "faq" : "login";
  const current = historyStack[historyStack.length - 1];
  if (push && id !== current) historyStack.push(id);
  document.querySelectorAll(".screen").forEach(s => s.classList.remove("active"));
  document.getElementById(id).classList.add("active");
  document.getElementById("backBtn").classList.toggle("hidden", id === "landing" || historyStack.length <= 1);
  try {
    if (id === "home") await renderHome();
    if (id === "data") await renderData();
    if (id === "status") await renderStatus();
    if (id === "chat") await renderChat();
    if (id === "faq") await renderFaq();
    if (id === "crm") await renderCrm();
    if (id === "create") toggleTitleField();
  } catch (error) { console.error(error); showSiteMessage(error.message, "error"); }
}

function goBack() {
  if (historyStack.length <= 1) return;
  historyStack.pop();
  showScreen(historyStack[historyStack.length - 1] || "landing", false);
}

function showSiteMessage(text, type = "success") {
  const message = document.getElementById("faqAdminMessage");
  if (!message) return;
  message.textContent = text;
  message.className = `inline-message ${type}`;
  message.classList.remove("hidden");
  setTimeout(() => message.classList.add("hidden"), 3500);
}

document.querySelectorAll("[data-route]").forEach(el => el.addEventListener("click", () => showScreen(el.dataset.route)));
document.getElementById("homeNavBtn").addEventListener("click", () => showScreen(isLoggedIn ? "home" : "landing"));
document.getElementById("logoutBtn").addEventListener("click", logout);
document.getElementById("backBtn").addEventListener("click", goBack);
document.getElementById("category").addEventListener("change", toggleTitleField);
document.getElementById("faqSearch").addEventListener("input", renderFaq);
document.getElementById("addFaqBtn").addEventListener("click", addFaqArticle);
document.getElementById("reloadDataBtn").addEventListener("click", renderData);

document.getElementById("loginBtn").addEventListener("click", () => {
  const role = document.getElementById("roleSelect").value;
  currentUser = {
    id: role === "mentor" ? "u_mentor_1" : role === "curator" ? "u_curator_1" : "u_student_1",
    name: role === "mentor" ? "Максим Орлов" : role === "curator" ? "Куратор ИКИТ" : "Артём Кузнецов",
    role
  };
  isLoggedIn = true;
  updateAuthNav();
  showScreen("home");
});

async function renderHome() {
  if (!isLoggedIn) { showScreen("landing", false); return; }
  const requests = await loadRequests();
  document.getElementById("homeTitle").textContent = `Главный экран — ${currentUser.name}`;
  document.getElementById("homeSubtitle").textContent = currentUser.role === "student" ? "Создавайте несколько заявок и отслеживайте каждую отдельно." : currentUser.role === "mentor" ? "Просматривайте заявки и отвечайте первокурсникам." : "Просматривайте обращения и управляйте FAQ.";
  document.getElementById("studentHome").classList.toggle("hidden", currentUser.role !== "student");
  document.getElementById("mentorHome").classList.toggle("hidden", currentUser.role !== "mentor");
  document.getElementById("curatorHome").classList.toggle("hidden", currentUser.role !== "curator");
  if (currentUser.role === "student") {
    const mine = requests.filter(r => r.student_id === currentUser.id);
    document.getElementById("studentRequestList").innerHTML = mine.map(r => `<div class="request-row"><b>${r.title}</b><br><span class="muted">Категория:</span> ${r.category}<br><span class="muted">Создана:</span> ${new Date(r.created_at).toLocaleString()}<br><span class="status-pill ${statusClass(r.status)}">${statusText(r.status)}</span>${r.feedback ? `<br><br><b>Оценка:</b> ${r.feedback.rating}/5 — ${r.feedback.comment || "без комментария"}` : ""}<div class="row-actions"><button class="primary-btn" onclick="openStatus('${r.id}')">Открыть статус</button><button class="ghost-btn" onclick="openChat('${r.id}')">Открыть чат</button></div></div>`).join("") || `<div class="empty-state">Пока нет заявок. Можно создать первую.</div>`;
  }
  if (currentUser.role === "mentor") {
    const list = requests.filter(r => r.status !== "completed");
    document.getElementById("mentorRequestList").innerHTML = list.map(r => `<div class="request-row"><b>${r.title}</b><br><span class="muted">Категория:</span> ${r.category}<br><span class="muted">Группа:</span> ${r.group_name}<br><span class="muted">Описание:</span> ${r.description}<br><span class="status-pill ${statusClass(r.status)}">${statusText(r.status)}</span><div class="row-actions"><button class="primary-btn" onclick="openChat('${r.id}')">Открыть чат</button></div></div>`).join("") || `<div class="empty-state">Новых заявок нет.</div>`;
  }
  if (currentUser.role === "curator") {
    document.getElementById("curatorRequestList").innerHTML = requests.map(r => `<div class="request-row"><b>${r.title}</b><br><span class="muted">Студент:</span> ${r.student_name}<br><span class="muted">Категория:</span> ${r.category}<br><span class="muted">Группа:</span> ${r.group_name}<br><span class="muted">Описание:</span> ${r.description}<br><span class="status-pill ${statusClass(r.status)}">${statusText(r.status)}</span><div class="row-actions"><button class="primary-btn" onclick="openStatus('${r.id}')">Открыть статус</button><button class="ghost-btn" onclick="openChat('${r.id}')">Просмотреть чат</button></div></div>`).join("") || `<div class="empty-state">Данных пока нет.</div>`;
  }
}

document.getElementById("requestForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const category = document.getElementById("category").value;
  const customTitle = document.getElementById("title").value.trim();
  const payload = {
    student_id: currentUser.id,
    student_name: currentUser.name,
    category,
    title: category === "Другое" ? customTitle : category,
    description: document.getElementById("description").value.trim(),
    group_name: document.getElementById("groupName").value.trim(),
    phone: document.getElementById("phone").value.trim()
  };
  try {
    const result = await api("/api/requests", { method: "POST", body: JSON.stringify(payload) });
    currentRequestId = result.request.id;
    e.target.reset();
    document.getElementById("groupName").value = "ИКИТ-1";
    toggleTitleField();
    await showScreen("status");
  } catch (error) { showSiteMessage("Не удалось создать заявку: " + error.message, "error"); }
});

function openStatus(id) { currentRequestId = id; showScreen("status"); }
async function renderStatus() {
  const requests = await loadRequests();
  const r = requests.find(x => x.id === currentRequestId) || requests.slice(-1)[0];
  if (!r) { document.getElementById("statusPanel").innerHTML = `<div class="empty-state">Заявка не найдена.</div>`; return; }
  currentRequestId = r.id;
  const steps = [["created", "1. Заявка создана"], ["in_progress", "2. Наставник начал работу"], ["completed", "3. Выполнена"]];
  const activeIndex = steps.findIndex(s => s[0] === r.status);
  document.getElementById("statusPanel").innerHTML = `<h3>${r.title}</h3><p><b>Категория:</b> ${r.category}</p><p><b>Описание:</b> ${r.description}</p><p><b>ID заявки:</b> ${r.id}</p><div class="status-steps">${steps.map((s, i) => `<div class="status-step ${i <= activeIndex ? "active" : ""}">${s[1]}</div>`).join("")}</div>${r.feedback ? `<div class="hint-box"><b>Оценка помощи:</b> ${r.feedback.rating}/5<br>${r.feedback.comment || ""}</div>` : ""}<div class="actions"><button class="primary-btn" onclick="openChat('${r.id}')">Открыть чат</button>${currentUser.role === "student" && r.status === "completed" && !r.feedback ? `<button class="primary-btn" onclick="openRatingModal('${r.id}')">Оставить оценку</button>` : ""}${currentUser.role === "student" ? `<button class="primary-btn" onclick="showScreen('create')">Создать еще одну заявку</button>` : ""}<button class="ghost-btn" onclick="showScreen('home')">На главный экран</button></div>`;
}

function openChat(id) { currentRequestId = id; showScreen("chat"); }
async function renderChat() {
  const requests = await loadRequests();
  const r = requests.find(x => x.id === currentRequestId);
  const isCurator = currentUser.role === "curator";
  document.getElementById("curatorChatNotice").classList.toggle("hidden", !isCurator);
  document.getElementById("chatInputRow").classList.toggle("hidden", isCurator);
  const finishBtn = document.getElementById("finishBtn");
  if (!r) { finishBtn.classList.add("hidden"); document.getElementById("chatBox").innerHTML = `<div class="empty-state">Чат не найден.</div>`; return; }
  if (currentUser.role === "mentor") { finishBtn.textContent = "Завершить чат"; finishBtn.classList.toggle("hidden", r.status === "completed"); }
  else if (currentUser.role === "student") { if (r.status === "completed") { finishBtn.textContent = "Оценить помощь"; finishBtn.classList.toggle("hidden", !!r.feedback); } else { finishBtn.textContent = "Завершить чат и оценить помощь"; finishBtn.classList.remove("hidden"); } }
  else finishBtn.classList.add("hidden");
  document.getElementById("chatBox").innerHTML = r.messages.map(m => `<div class="msg ${m.sender_id === currentUser.id ? "me" : ""}"><b>${m.sender_name}</b><br>${m.text}</div>`).join("") || `<div class="empty-state">Сообщений пока нет.</div>`;
}

document.getElementById("sendMessageBtn").addEventListener("click", async () => {
  const text = document.getElementById("messageInput").value.trim();
  if (!text || !currentRequestId) return;
  try {
    await api(`/api/requests/${currentRequestId}/messages`, { method: "POST", body: JSON.stringify({ sender_id: currentUser.id, sender_name: currentUser.name, role: currentUser.role, text }) });
    document.getElementById("messageInput").value = "";
    await renderChat();
  } catch (error) { showSiteMessage("Не удалось отправить сообщение: " + error.message, "error"); }
});

document.getElementById("finishBtn").addEventListener("click", async () => {
  if (!currentRequestId) return;
  if (currentUser.role === "mentor") await completeRequest("Наставник завершил чат. Оценку должен оставить первокурсник.");
  if (currentUser.role === "student") { await completeRequest("Первокурсник завершил чат"); openRatingModal(currentRequestId); }
});

async function completeRequest(comment) {
  try {
    await api(`/api/requests/${currentRequestId}/complete`, { method: "POST", body: JSON.stringify({ user_id: currentUser.id, user_name: currentUser.name, role: currentUser.role, comment }) });
    await showScreen("status");
  } catch (error) { showSiteMessage("Не удалось завершить чат: " + error.message, "error"); }
}

function openRatingModal(requestId = currentRequestId) {
  currentRequestId = requestId;
  const r = getRequests().find(x => x.id === currentRequestId);
  if (!r || currentUser.role !== "student" || r.status !== "completed") return;
  document.getElementById("ratingModal").classList.remove("hidden");
}
function closeRatingModal() { document.getElementById("ratingModal").classList.add("hidden"); }
document.getElementById("closeRatingBtn").addEventListener("click", closeRatingModal);
document.getElementById("cancelRatingBtn").addEventListener("click", closeRatingModal);
document.getElementById("saveRatingBtn").addEventListener("click", async () => {
  if (!currentRequestId || currentUser.role !== "student") return;
  try {
    await api(`/api/requests/${currentRequestId}/feedback`, { method: "POST", body: JSON.stringify({ user_id: currentUser.id, rating: Number(document.getElementById("ratingValue").value), comment: document.getElementById("ratingComment").value.trim() }) });
    document.getElementById("ratingComment").value = "";
    closeRatingModal();
    await showScreen("status");
  } catch (error) { showSiteMessage("Не удалось сохранить оценку: " + error.message, "error"); }
});

async function renderFaq() {
  await loadFaq();
  const query = (document.getElementById("faqSearch")?.value || "").trim().toLowerCase();
  const filtered = getFaqArticles().filter(item => `${item.category} ${item.question} ${item.answer}`.toLowerCase().includes(query));
  const list = document.getElementById("faqList");
  const empty = document.getElementById("faqEmpty");
  list.innerHTML = filtered.map(item => `<div class="faq-item"><span class="faq-category">${item.category}</span><br><b>${item.question}</b><p>${item.answer}</p></div>`).join("");
  empty.classList.toggle("hidden", filtered.length > 0);
  updateFaqAdminVisibility();
  updateFaqCreateButtonVisibility();
}
function updateFaqAdminVisibility() {
  const panel = document.getElementById("faqAdminPanel");
  if (!panel) return;
  panel.classList.toggle("hidden", !(isLoggedIn && currentUser.role === "curator"));
  renderCuratorFaqList();
}
function updateFaqCreateButtonVisibility() {
  const createBtn = document.getElementById("faqCreateRequestBtn");
  const notice = document.getElementById("faqRoleNotice");
  if (!createBtn || !notice) return;
  const canCreateRequest = isLoggedIn && currentUser.role === "student";
  createBtn.classList.toggle("hidden", !canCreateRequest);
  if (!isLoggedIn) { notice.textContent = "Чтобы создать заявку, войдите как первокурсник."; notice.className = "inline-message"; notice.classList.remove("hidden"); }
  else if (currentUser.role === "mentor") { notice.textContent = "Наставник может читать FAQ, но не может создавать заявки."; notice.className = "inline-message"; notice.classList.remove("hidden"); }
  else if (currentUser.role === "curator") { notice.textContent = "Куратор может добавлять FAQ, но не может создавать заявки."; notice.className = "inline-message"; notice.classList.remove("hidden"); }
  else notice.classList.add("hidden");
}
async function addFaqArticle() {
  if (currentUser.role !== "curator") { showSiteMessage("Добавлять FAQ может только куратор.", "error"); return; }
  const category = document.getElementById("faqCategoryInput").value;
  const question = document.getElementById("faqQuestionInput").value.trim();
  const answer = document.getElementById("faqAnswerInput").value.trim();
  if (!question || !answer) { showSiteMessage("Заполните вопрос и ответ.", "error"); return; }
  try {
    await api("/api/faq", { method: "POST", body: JSON.stringify({ category, question, answer, created_by: currentUser.id, created_by_name: currentUser.name }) });
    document.getElementById("faqQuestionInput").value = "";
    document.getElementById("faqAnswerInput").value = "";
    await renderFaq();
    showSiteMessage("Запись добавлена в FAQ.", "success");
  } catch (error) { showSiteMessage("Ошибка сохранения FAQ: " + error.message, "error"); }
}
async function deleteFaqArticle(id) {
  try { await api(`/api/faq/${id}`, { method: "DELETE" }); await renderFaq(); }
  catch (error) { showSiteMessage("Ошибка удаления FAQ: " + error.message, "error"); }
}
function renderCuratorFaqList() {
  const container = document.getElementById("curatorFaqList");
  if (!container) return;
  const custom = getCustomFaqArticles();
  container.innerHTML = custom.map(item => `<div class="faq-mini-item"><span class="faq-category">${item.category}</span><br><b>${item.question}</b><p>${item.answer}</p><div class="faq-actions"><button class="small-btn danger" onclick="deleteFaqArticle('${item.id}')">Удалить</button></div></div>`).join("") || `<div class="empty-state">Куратор еще не добавил свои FAQ-записи.</div>`;
}

document.getElementById("seedBtn").addEventListener("click", async () => { await api("/api/seed", { method: "POST" }); await renderData(); });
document.getElementById("clearBtn").addEventListener("click", async () => { await api("/api/reset", { method: "POST" }); await renderData(); });
async function renderData() {
  const data = { requests: await loadRequests(), custom_faq_articles: await api("/api/faq") };
  document.getElementById("dataView").textContent = JSON.stringify(data, null, 2);
}

toggleTitleField();
updateAuthNav();
loadRequests().catch(console.error);
loadFaq().catch(console.error);
showScreen("landing", false);


/* ---------- CRM v17: CampusBuddy request center ---------- */

let crmStatusFilter = "all";
let crmCategoryFilter = "all";
let crmSearchValue = "";

function crmIsManagerRole() {
  return isLoggedIn && (currentUser.role === "mentor" || currentUser.role === "curator");
}

function ensureCrmFields(request) {
  if (!request.crm_comment) request.crm_comment = "";
  return request;
}

async function crmLoadRequests() {
  let data = [];

  if (typeof loadRequests === "function") {
    data = await loadRequests();
  } else if (typeof getRequests === "function") {
    data = getRequests();
  }

  data.forEach(ensureCrmFields);
  return data;
}

async function crmSaveRequestPatch(id, patch) {
  if (typeof api === "function") {
    try {
      const result = await api(`/api/requests/${id}/crm`, {
        method: "PATCH",
        body: JSON.stringify(patch)
      });
      if (typeof loadRequests === "function") await loadRequests();
      return result;
    } catch (e) {
      console.warn("API PATCH недоступен, используется fallback:", e.message);
    }
  }

  if (typeof getRequests === "function" && typeof saveRequests === "function") {
    const requests = getRequests().map(item => {
      if (item.id === id) {
        return {
          ...item,
          ...patch,
          updated_at: new Date().toISOString()
        };
      }
      return item;
    });
    saveRequests(requests);
    return { request: requests.find(item => item.id === id) };
  }

  return null;
}

function crmStatusOptions(current) {
  const statuses = [
    ["created", "Новая"],
    ["in_progress", "В работе"],
    ["completed", "Закрыта"]
  ];

  return statuses.map(([value, label]) => (
    `<option value="${value}" ${current === value ? "selected" : ""}>${label}</option>`
  )).join("");
}

function crmStatusChip(status) {
  const label = {
    created: "Новая",
    in_progress: "В работе",
    completed: "Закрыта"
  }[status] || status;

  return `<span class="campus-status-chip campus-status-${status}">${label}</span>`;
}

function crmCalculateStats(requests) {
  return {
    total: requests.length,
    created: requests.filter(r => r.status === "created").length,
    progress: requests.filter(r => r.status === "in_progress").length,
    completed: requests.filter(r => r.status === "completed").length
  };
}

function crmSetStats(stats) {
  const ids = {
    crmTotal: stats.total,
    crmCreated: stats.created,
    crmProgress: stats.progress,
    crmCompleted: stats.completed
  };

  Object.entries(ids).forEach(([id, value]) => {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
  });
}

function crmApplyFilters(requests) {
  return requests.filter(r => {
    if (crmStatusFilter !== "all" && r.status !== crmStatusFilter) return false;
    if (crmCategoryFilter !== "all" && r.category !== crmCategoryFilter) return false;

    const search = crmSearchValue.trim().toLowerCase();
    if (!search) return true;

    const haystack = [
      r.id,
      r.student_name,
      r.category,
      r.title,
      r.description,
      r.group_name,
      r.phone,
      r.mentor_id,
      r.crm_comment
    ].join(" ").toLowerCase();

    return haystack.includes(search);
  });
}

async function renderCrm() {
  const notice = document.getElementById("crmAccessNotice");
  const cards = document.getElementById("crmCards");

  if (!notice || !cards) return;

  if (!crmIsManagerRole()) {
    notice.textContent = "Центр обращений доступен только наставнику и куратору.";
    notice.className = "inline-message";
    notice.classList.remove("hidden");
    cards.innerHTML = "";
    crmSetStats(crmCalculateStats([]));
    return;
  }

  notice.classList.add("hidden");

  const requests = (await crmLoadRequests()).map(ensureCrmFields);
  crmSetStats(crmCalculateStats(requests));

  const filtered = crmApplyFilters(requests);

  cards.innerHTML = filtered.map(r => `
    <article class="campus-request-card">
      <div class="campus-request-top">
        <div>
          <div class="campus-request-title">
            <b>${r.title || "Заявка"}</b>
            <span class="campus-category-chip">${r.category || "Без категории"}</span>
            ${crmStatusChip(r.status)}
          </div>
          <div class="campus-request-meta">
            <span>ID: ${r.id}</span>
            <span>${r.created_at ? new Date(r.created_at).toLocaleString() : ""}</span>
            <span>Группа: ${r.group_name || "—"}</span>
          </div>
        </div>
        <div>
          <b>${r.student_name || "—"}</b><br>
          <span class="muted">${r.phone || ""}</span>
        </div>
      </div>

      <div class="campus-request-description">
        <b>Описание проблемы:</b><br>
        ${r.description || "Описание не указано"}
      </div>

      <div class="campus-crm-fields">
        <div>
          <label>Статус обращения</label>
          <select onchange="crmUpdateField('${r.id}', 'status', this.value)">
            ${crmStatusOptions(r.status)}
          </select>
        </div>

        <div>
          <label>Наставник</label>
          <input value="${r.mentor_id || ""}" placeholder="например: u_mentor_1" onchange="crmUpdateField('${r.id}', 'mentor_id', this.value)" />
        </div>

        <div>
          <label>Комментарий куратора / наставника</label>
          <input value="${r.crm_comment || ""}" placeholder="Внутренний комментарий" onchange="crmUpdateField('${r.id}', 'crm_comment', this.value)" />
        </div>
      </div>

      <div class="campus-card-actions">
        <button class="small-btn" onclick="openStatus('${r.id}')">Открыть статус</button>
        <button class="small-btn" onclick="openChat('${r.id}')">Открыть чат</button>
      </div>
    </article>
  `).join("") || `<div class="empty-state">Обращений по выбранным фильтрам нет.</div>`;
}

async function crmUpdateField(id, field, value) {
  await crmSaveRequestPatch(id, { [field]: value });
  await renderCrm();
}

function crmExportCsv() {
  crmLoadRequests().then(requests => {
    const rows = [
      ["id", "created_at", "student_name", "group_name", "phone", "category", "description", "status", "mentor_id", "crm_comment"]
    ];

    requests.forEach(r => {
      rows.push([
        r.id || "",
        r.created_at || "",
        r.student_name || "",
        r.group_name || "",
        r.phone || "",
        r.category || "",
        (r.description || "").replace(/\n/g, " "),
        r.status || "",
        r.mentor_id || "",
        r.crm_comment || ""
      ]);
    });

    const csv = rows.map(row => row.map(value => `"${String(value).replace(/"/g, '""')}"`).join(";")).join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = url;
    link.download = "campusbuddy_requests.csv";
    link.click();

    URL.revokeObjectURL(url);
  });
}

function crmInitEvents() {
  document.querySelectorAll("[data-crm-status]").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-crm-status]").forEach(item => item.classList.remove("active"));
      btn.classList.add("active");
      crmStatusFilter = btn.dataset.crmStatus;
      renderCrm();
    });
  });

  const categoryFilter = document.getElementById("crmCategoryFilter");
  if (categoryFilter) {
    categoryFilter.addEventListener("change", () => {
      crmCategoryFilter = categoryFilter.value;
      renderCrm();
    });
  }

  const search = document.getElementById("crmSearch");
  if (search) {
    search.addEventListener("input", () => {
      crmSearchValue = search.value;
      renderCrm();
    });
  }

  const exportBtn = document.getElementById("crmExportBtn");
  if (exportBtn) exportBtn.addEventListener("click", crmExportCsv);

  const refreshBtn = document.getElementById("crmRefreshBtn");
  if (refreshBtn) refreshBtn.addEventListener("click", renderCrm);
}

crmInitEvents();
