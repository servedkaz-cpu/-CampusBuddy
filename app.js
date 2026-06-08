const STORAGE_KEY = "campusbuddy_requests";
const FAQ_STORAGE_KEY = "campusbuddy_faq_articles";

const defaultFaqArticles = [
  {
    id: "faq_default_1",
    category: "Справки и документы",
    question: "Какие документы нужны для справки?",
    answer: "Обычно нужен паспорт, студенческий билет и заявление. Точный список уточняйте у куратора.",
    created_by: "system",
    is_default: true
  },
  {
    id: "faq_default_2",
    category: "Общежитие",
    question: "Куда обращаться по общежитию?",
    answer: "Сначала проверьте инструкцию института, затем обратитесь к куратору или в деканат.",
    created_by: "system",
    is_default: true
  },
  {
    id: "faq_default_3",
    category: "Другое",
    question: "Что делать, если не нашел ответ?",
    answer: "Создайте заявку, и наставник поможет разобраться.",
    created_by: "system",
    is_default: true
  }
];

let currentUser = { id: "u_student_1", name: "Артём Кузнецов", role: "student" };
let isLoggedIn = false;
let currentRequestId = null;
let historyStack = ["landing"];

document.querySelectorAll("[data-route]").forEach(el => {
  el.addEventListener("click", () => showScreen(el.dataset.route));
});

document.getElementById("homeNavBtn").addEventListener("click", () => {
  showScreen(isLoggedIn ? "home" : "landing");
});

document.getElementById("logoutBtn").addEventListener("click", logout);

document.getElementById("backBtn").addEventListener("click", goBack);
document.getElementById("category").addEventListener("change", toggleTitleField);
document.getElementById("faqSearch").addEventListener("input", renderFaq);
document.getElementById("addFaqBtn").addEventListener("click", addFaqArticle);

function updateAuthNav() {
  const roleBtn = document.getElementById("roleNavBtn");
  const logoutBtn = document.getElementById("logoutBtn");

  if (isLoggedIn) {
    roleBtn.textContent = "Сменить аккаунт";
    logoutBtn.classList.remove("hidden");
  } else {
    roleBtn.textContent = "Вход";
    logoutBtn.classList.add("hidden");
  }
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

  if (category === "Другое") {
    titleField.classList.remove("hidden");
    titleInput.required = true;
  } else {
    titleField.classList.add("hidden");
    titleInput.required = false;
    titleInput.value = "";
  }
}

function showScreen(id, push = true) {
  if (id === "create" && (!isLoggedIn || currentUser.role !== "student")) {
    id = isLoggedIn ? "faq" : "login";
  }

  const current = historyStack[historyStack.length - 1];

  if (push && id !== current) {
    historyStack.push(id);
  }

  document.querySelectorAll(".screen").forEach(s => s.classList.remove("active"));
  document.getElementById(id).classList.add("active");

  document.getElementById("backBtn").classList.toggle("hidden", id === "landing" || historyStack.length <= 1);

  if (id === "home") renderHome();
  if (id === "data") renderData();
  if (id === "status") renderStatus();
  if (id === "chat") renderChat();
  if (id === "faq") renderFaq();
  if (id === "create") toggleTitleField();
}

function goBack() {
  if (historyStack.length <= 1) return;
  historyStack.pop();
  const prev = historyStack[historyStack.length - 1] || "landing";
  showScreen(prev, false);
}

function getRequests() {
  return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
}

function saveRequests(requests) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(requests, null, 2));
}

function getCustomFaqArticles() {
  return JSON.parse(localStorage.getItem(FAQ_STORAGE_KEY) || "[]");
}

function saveCustomFaqArticles(articles) {
  localStorage.setItem(FAQ_STORAGE_KEY, JSON.stringify(articles, null, 2));
}

function getFaqArticles() {
  return [...defaultFaqArticles, ...getCustomFaqArticles()];
}

function renderFaq() {
  const query = (document.getElementById("faqSearch")?.value || "").trim().toLowerCase();
  const articles = getFaqArticles();

  const filtered = articles.filter(item => {
    const haystack = `${item.category} ${item.question} ${item.answer}`.toLowerCase();
    return haystack.includes(query);
  });

  const list = document.getElementById("faqList");
  const empty = document.getElementById("faqEmpty");

  if (!list || !empty) return;

  list.innerHTML = filtered.map(item => `
    <div class="faq-item">
      <span class="faq-category">${item.category}</span><br>
      <b>${item.question}</b>
      <p>${item.answer}</p>
    </div>
  `).join("");

  empty.classList.toggle("hidden", filtered.length > 0);

  updateFaqAdminVisibility();
  updateFaqCreateButtonVisibility();
}

function showFaqAdminMessage(text, type = "success") {
  const message = document.getElementById("faqAdminMessage");
  if (!message) return;

  message.textContent = text;
  message.className = `inline-message ${type}`;
  message.classList.remove("hidden");

  setTimeout(() => {
    message.classList.add("hidden");
  }, 3500);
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

  if (!isLoggedIn) {
    notice.textContent = "Чтобы создать заявку, войдите как первокурсник.";
    notice.className = "inline-message";
    notice.classList.remove("hidden");
  } else if (currentUser.role === "mentor") {
    notice.textContent = "Наставник может читать FAQ, но не может создавать заявки.";
    notice.className = "inline-message";
    notice.classList.remove("hidden");
  } else if (currentUser.role === "curator") {
    notice.textContent = "Куратор может добавлять FAQ, но не может создавать заявки.";
    notice.className = "inline-message";
    notice.classList.remove("hidden");
  } else {
    notice.classList.add("hidden");
  }
}

function addFaqArticle() {
  if (currentUser.role !== "curator") {
    showFaqAdminMessage("Добавлять FAQ может только куратор.", "error");
    return;
  }

  const category = document.getElementById("faqCategoryInput").value;
  const question = document.getElementById("faqQuestionInput").value.trim();
  const answer = document.getElementById("faqAnswerInput").value.trim();

  if (!question || !answer) {
    showFaqAdminMessage("Заполните вопрос и ответ.", "error");
    return;
  }

  const custom = getCustomFaqArticles();
  custom.push({
    id: "faq_" + Math.random().toString(36).slice(2, 9),
    category,
    question,
    answer,
    created_by: currentUser.id,
    created_by_name: currentUser.name,
    created_at: new Date().toISOString(),
    is_default: false
  });

  saveCustomFaqArticles(custom);

  document.getElementById("faqQuestionInput").value = "";
  document.getElementById("faqAnswerInput").value = "";

  renderCuratorFaqList();
  renderFaq();
  updateFaqAdminVisibility();

  showFaqAdminMessage("Запись добавлена в FAQ.", "success");
}

function deleteFaqArticle(id) {
  const custom = getCustomFaqArticles().filter(item => item.id !== id);
  saveCustomFaqArticles(custom);
  renderCuratorFaqList();
  renderFaq();
}

function renderCuratorFaqList() {
  const container = document.getElementById("curatorFaqList");
  if (!container) return;

  const custom = getCustomFaqArticles();

  container.innerHTML = custom.map(item => `
    <div class="faq-mini-item">
      <span class="faq-category">${item.category}</span><br>
      <b>${item.question}</b>
      <p>${item.answer}</p>
      <div class="faq-actions">
        <button class="small-btn danger" onclick="deleteFaqArticle('${item.id}')">Удалить</button>
      </div>
    </div>
  `).join("") || `<div class="empty-state">Куратор еще не добавил свои FAQ-записи.</div>`;
}

function makeId() {
  return "req_" + Math.random().toString(36).slice(2, 9);
}

function statusClass(status) {
  if (status === "in_progress") return "in_progress";
  if (status === "completed") return "completed";
  return "";
}

function statusText(status) {
  return {
    created: "создана",
    in_progress: "в работе",
    completed: "выполнена",
    cancelled: "отменена"
  }[status] || status;
}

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

function renderHome() {
  if (!isLoggedIn) {
    showScreen("landing", false);
    return;
  }

  document.getElementById("homeTitle").textContent = `Главный экран — ${currentUser.name}`;
  document.getElementById("homeSubtitle").textContent =
    currentUser.role === "student" ? "Создавайте несколько заявок и отслеживайте каждую отдельно." :
    currentUser.role === "mentor" ? "Принимайте заявки и отвечайте первокурсникам." :
    "Просматривайте обращения и обновляйте официальную информацию.";

  document.getElementById("studentHome").classList.toggle("hidden", currentUser.role !== "student");
  document.getElementById("mentorHome").classList.toggle("hidden", currentUser.role !== "mentor");
  document.getElementById("curatorHome").classList.toggle("hidden", currentUser.role !== "curator");

  const requests = getRequests();

  if (currentUser.role === "student") {
    const mine = requests.filter(r => r.student_id === currentUser.id);
    document.getElementById("studentRequestList").innerHTML = mine.map(r => `
      <div class="request-row">
        <b>${r.title}</b><br>
        <span class="muted">Категория:</span> ${r.category}<br>
        <span class="muted">Создана:</span> ${new Date(r.created_at).toLocaleString()}<br>
        <span class="status-pill ${statusClass(r.status)}">${statusText(r.status)}</span>
        ${r.feedback ? `<br><br><b>Оценка:</b> ${r.feedback.rating}/5 — ${r.feedback.comment || "без комментария"}` : ""}
        <div class="row-actions">
          <button class="primary-btn" onclick="openStatus('${r.id}')">Открыть статус</button>
          <button class="ghost-btn" onclick="openChat('${r.id}')">Открыть чат</button>
        </div>
      </div>
    `).join("") || `<div class="empty-state">Пока нет заявок. Можно создать первую.</div>`;
  }

  if (currentUser.role === "mentor") {
    const list = requests.filter(r => r.status !== "completed");
    document.getElementById("mentorRequestList").innerHTML = list.map(r => `
      <div class="request-row">
        <b>${r.title}</b><br>
        <span class="muted">Категория:</span> ${r.category}<br>
        <span class="muted">Группа:</span> ${r.group_name}<br>
        <span class="muted">Описание:</span> ${r.description}<br>
        <span class="status-pill ${statusClass(r.status)}">${statusText(r.status)}</span>
        <div class="row-actions">
          <button class="primary-btn" onclick="openChat('${r.id}')">Открыть чат</button>
        </div>
      </div>
    `).join("") || `<div class="empty-state">Новых заявок нет.</div>`;
  }

  if (currentUser.role === "curator") {
    document.getElementById("curatorRequestList").innerHTML = requests.map(r => `
      <div class="request-row">
        <b>${r.title}</b><br>
        <span class="muted">Студент:</span> ${r.student_name}<br>
        <span class="muted">Категория:</span> ${r.category}<br>
        <span class="muted">Группа:</span> ${r.group_name}<br>
        <span class="muted">Описание:</span> ${r.description}<br>
        <span class="status-pill ${statusClass(r.status)}">${statusText(r.status)}</span>
        <div class="row-actions">
          <button class="primary-btn" onclick="openStatus('${r.id}')">Открыть статус</button>
          <button class="ghost-btn" onclick="openChat('${r.id}')">Просмотреть чат</button>
        </div>
      </div>
    `).join("") || `<div class="empty-state">Данных пока нет.</div>`;
  }
}

document.getElementById("requestForm").addEventListener("submit", (e) => {
  e.preventDefault();

  const category = document.getElementById("category").value;
  const customTitle = document.getElementById("title").value.trim();
  const description = document.getElementById("description").value.trim();

  const requestTitle = category === "Другое"
    ? customTitle
    : category;

  const requests = getRequests();
  const request = {
    id: makeId(),
    student_id: currentUser.id,
    student_name: currentUser.name,
    mentor_id: null,
    category,
    title: requestTitle,
    description,
    group_name: document.getElementById("groupName").value.trim(),
    phone: document.getElementById("phone").value.trim(),
    status: "created",
    status_history: [{ status: "created", changed_at: new Date().toISOString(), changed_by: currentUser.id }],
    messages: [],
    feedback: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    crm_external_id: null,
    webhook_status: "pending"
  };

  requests.push(request);
  saveRequests(requests);
  currentRequestId = request.id;

  e.target.reset();
  document.getElementById("groupName").value = "ИКИТ-1";
  toggleTitleField();

  showScreen("status");
});

function openStatus(id) {
  currentRequestId = id;
  showScreen("status");
}

function renderStatus() {
  const r = getRequests().find(x => x.id === currentRequestId) || getRequests().slice(-1)[0];
  if (!r) {
    document.getElementById("statusPanel").innerHTML = `<div class="empty-state">Заявка не найдена.</div>`;
    return;
  }
  currentRequestId = r.id;

  const steps = [
    ["created", "1. Заявка создана"],
    ["in_progress", "2. Принята наставником"],
    ["completed", "3. Выполнена"]
  ];

  const activeIndex = steps.findIndex(s => s[0] === r.status);

  document.getElementById("statusPanel").innerHTML = `
    <h3>${r.title}</h3>
    <p><b>Категория:</b> ${r.category}</p>
    <p><b>Описание:</b> ${r.description}</p>
    <p><b>ID заявки:</b> ${r.id}</p>
    <div class="status-steps">
      ${steps.map((s, i) => `<div class="status-step ${i <= activeIndex ? "active" : ""}">${s[1]}</div>`).join("")}
    </div>
    ${r.feedback ? `<div class="hint-box"><b>Оценка помощи:</b> ${r.feedback.rating}/5<br>${r.feedback.comment || ""}</div>` : ""}
    <div class="actions">
      <button class="primary-btn" onclick="openChat('${r.id}')">Открыть чат</button>
      ${currentUser.role === "student" && r.status === "completed" && !r.feedback
        ? `<button class="primary-btn" onclick="openRatingModal('${r.id}')">Оставить оценку</button>`
        : ""}
      ${currentUser.role === "student"
        ? `<button class="primary-btn" onclick="showScreen('create')">Создать еще одну заявку</button>`
        : ""}
      <button class="ghost-btn" onclick="showScreen('home')">На главный экран</button>
    </div>
  `;
}

function acceptRequest(id) {
  const requests = getRequests();
  const r = requests.find(x => x.id === id);
  if (!r) return;
  r.mentor_id = currentUser.id;
  r.status = "in_progress";
  r.updated_at = new Date().toISOString();
  r.status_history.push({ status: "in_progress", changed_at: new Date().toISOString(), changed_by: currentUser.id });

  if (!r.messages.length) {
    r.messages.push({
      sender_id: currentUser.id,
      sender_name: currentUser.name,
      text: "Я принял заявку. Сейчас подскажу.",
      sent_at: new Date().toISOString()
    });
  }

  saveRequests(requests);
  currentRequestId = id;
  showScreen("chat");
}

function openChat(id) {
  currentRequestId = id;
  showScreen("chat");
}

function renderChat() {
  const r = getRequests().find(x => x.id === currentRequestId);
  const isCurator = currentUser.role === "curator";

  document.getElementById("curatorChatNotice").classList.toggle("hidden", !isCurator);
  document.getElementById("chatInputRow").classList.toggle("hidden", isCurator);

  const finishBtn = document.getElementById("finishBtn");

  if (!r) {
    finishBtn.classList.add("hidden");
    document.getElementById("chatBox").innerHTML = `<div class="empty-state">Чат не найден.</div>`;
    return;
  }

  if (currentUser.role === "mentor") {
    finishBtn.textContent = "Завершить чат";
    finishBtn.classList.toggle("hidden", r.status === "completed");
  } else if (currentUser.role === "student") {
    if (r.status === "completed") {
      finishBtn.textContent = "Оценить помощь";
      finishBtn.classList.toggle("hidden", !!r.feedback);
    } else {
      finishBtn.textContent = "Завершить чат и оценить помощь";
      finishBtn.classList.remove("hidden");
    }
  } else {
    finishBtn.classList.add("hidden");
  }

  document.getElementById("chatBox").innerHTML = r.messages.map(m => `
    <div class="msg ${m.sender_id === currentUser.id ? "me" : ""}">
      <b>${m.sender_name}</b><br>${m.text}
    </div>
  `).join("") || `<div class="empty-state">Сообщений пока нет.</div>`;
}

document.getElementById("sendMessageBtn").addEventListener("click", () => {
  const text = document.getElementById("messageInput").value.trim();
  if (!text || !currentRequestId) return;

  const requests = getRequests();
  const r = requests.find(x => x.id === currentRequestId);
  if (!r) return;

  const now = new Date().toISOString();

  r.messages.push({
    sender_id: currentUser.id,
    sender_name: currentUser.name,
    text,
    sent_at: now
  });

  // Если наставник написал в чат, заявка автоматически переходит в статус "в работе".
  if (currentUser.role === "mentor" && r.status === "created") {
    r.status = "in_progress";
    r.mentor_id = currentUser.id;
    r.status_history.push({
      status: "in_progress",
      changed_at: now,
      changed_by: currentUser.id,
      comment: "Статус изменен автоматически после сообщения наставника"
    });
  }

  r.updated_at = now;
  saveRequests(requests);

  document.getElementById("messageInput").value = "";
  renderChat();
});

document.getElementById("finishBtn").addEventListener("click", () => {
  if (!currentRequestId) return;

  if (currentUser.role === "mentor") {
    closeRequestByMentor();
    return;
  }

  if (currentUser.role === "student") {
    finishRequestByStudent();
  }
});

function finishRequestByStudent() {
  const requests = getRequests();
  const r = requests.find(x => x.id === currentRequestId);
  if (!r) return;

  if (r.status !== "completed") {
    const now = new Date().toISOString();

    r.status = "completed";
    r.updated_at = now;
    r.status_history.push({
      status: "completed",
      changed_at: now,
      changed_by: currentUser.id,
      comment: "Первокурсник завершил чат"
    });

    r.messages.push({
      sender_id: currentUser.id,
      sender_name: currentUser.name,
      text: "Я завершил чат. Помощь получена.",
      sent_at: now
    });

    saveRequests(requests);
  }

  openRatingModal(currentRequestId);
}

function closeRequestByMentor() {
  const requests = getRequests();
  const r = requests.find(x => x.id === currentRequestId);
  if (!r) return;

  const now = new Date().toISOString();

  r.status = "completed";
  r.mentor_id = currentUser.id;
  r.updated_at = now;
  r.status_history.push({
    status: "completed",
    changed_at: now,
    changed_by: currentUser.id,
    comment: "Наставник завершил чат. Оценку должен оставить первокурсник."
  });

  r.messages.push({
    sender_id: currentUser.id,
    sender_name: currentUser.name,
    text: "Я завершил чат. Если помощь получена, пожалуйста, оставь оценку.",
    sent_at: now
  });

  saveRequests(requests);
  showScreen("status");
}

function openRatingModal(requestId = currentRequestId) {
  currentRequestId = requestId;

  const r = getRequests().find(x => x.id === currentRequestId);
  if (!r || currentUser.role !== "student" || r.status !== "completed") return;

  document.getElementById("ratingModal").classList.remove("hidden");
}

function closeRatingModal() {
  document.getElementById("ratingModal").classList.add("hidden");
}

document.getElementById("closeRatingBtn").addEventListener("click", closeRatingModal);
document.getElementById("cancelRatingBtn").addEventListener("click", closeRatingModal);

document.getElementById("saveRatingBtn").addEventListener("click", () => {
  if (!currentRequestId || currentUser.role !== "student") return;

  const requests = getRequests();
  const r = requests.find(x => x.id === currentRequestId);
  if (!r || r.status !== "completed") return;

  r.status = "completed";
  r.feedback = {
    rating: Number(document.getElementById("ratingValue").value),
    comment: document.getElementById("ratingComment").value.trim(),
    created_at: new Date().toISOString()
  };
  r.status_history.push({
    status: "completed",
    changed_at: new Date().toISOString(),
    changed_by: currentUser.id,
    comment: "Первокурсник оставил оценку помощи"
  });
  r.updated_at = new Date().toISOString();

  saveRequests(requests);

  document.getElementById("ratingComment").value = "";
  closeRatingModal();
  showScreen("status");
});

document.getElementById("seedBtn").addEventListener("click", () => {
  const seed = [
    {
      id: "req_demo_1",
      student_id: "u_student_1",
      student_name: "Артём Кузнецов",
      mentor_id: "u_mentor_1",
      category: "Справки и документы",
      title: "Справки и документы",
      description: "Не знаю, куда обращаться за справкой для общежития.",
      group_name: "ИКИТ-1",
      phone: "+7 900 000-00-01",
      status: "completed",
      status_history: [{ status: "created", changed_at: "2026-06-01T09:00:00.000Z", changed_by: "u_student_1" }],
      messages: [{ sender_id: "u_mentor_1", sender_name: "Максим Орлов", text: "Обратись в деканат с паспортом и студенческим.", sent_at: "2026-06-01T09:10:00.000Z" }],
      feedback: { rating: 5, comment: "Ответ помог", created_at: "2026-06-01T09:20:00.000Z" },
      created_at: "2026-06-01T09:00:00.000Z",
      updated_at: "2026-06-01T09:20:00.000Z",
      crm_external_id: null,
      webhook_status: "pending"
    },
    {
      id: "req_demo_2",
      student_id: "u_student_1",
      student_name: "Артём Кузнецов",
      mentor_id: null,
      category: "Расписание",
      title: "Расписание",
      description: "В чате пишут, что пара перенесена, но в расписании старое время.",
      group_name: "ИКИТ-1",
      phone: "+7 900 000-00-02",
      status: "created",
      status_history: [{ status: "created", changed_at: "2026-06-02T10:00:00.000Z", changed_by: "u_student_1" }],
      messages: [],
      feedback: null,
      created_at: "2026-06-02T10:00:00.000Z",
      updated_at: "2026-06-02T10:00:00.000Z",
      crm_external_id: null,
      webhook_status: "pending"
    },
    {
      id: "req_demo_3",
      student_id: "u_student_1",
      student_name: "Артём Кузнецов",
      mentor_id: "u_mentor_1",
      category: "Другое",
      title: "Вопрос по пропуску",
      description: "Не понимаю, где можно получить временный пропуск.",
      group_name: "ИКИТ-1",
      phone: "+7 900 000-00-03",
      status: "in_progress",
      status_history: [{ status: "created", changed_at: "2026-06-03T11:00:00.000Z", changed_by: "u_student_1" }],
      messages: [{ sender_id: "u_mentor_1", sender_name: "Максим Орлов", text: "Сейчас уточню у куратора.", sent_at: "2026-06-03T11:15:00.000Z" }],
      feedback: null,
      created_at: "2026-06-03T11:00:00.000Z",
      updated_at: "2026-06-03T11:15:00.000Z",
      crm_external_id: null,
      webhook_status: "pending"
    }
  ];

  const existing = getRequests();
  saveRequests([...existing, ...seed]);
  renderData();
});

document.getElementById("clearBtn").addEventListener("click", () => {
  localStorage.removeItem(STORAGE_KEY);
  renderData();
});

function renderData() {
  const data = {
    requests: getRequests(),
    custom_faq_articles: getCustomFaqArticles()
  };
  document.getElementById("dataView").textContent = JSON.stringify(data, null, 2);
}

toggleTitleField();
updateAuthNav();
showScreen("landing", false);
