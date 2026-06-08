
const express = require("express");
const cors = require("cors");
const path = require("path");
const app = express();
const PORT = process.env.PORT || 3000;
app.use(cors());
app.use(express.json());
app.use(express.static(__dirname));

let crmRequests = [];
let faqArticles = [];
const now = () => new Date().toISOString();
const requestId = () => "req_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6);
const faqId = () => "faq_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6);

function findRequest(id) { return crmRequests.find(item => item.id === id); }
function requiredFields(body, fields) { return fields.filter(field => !body[field]); }

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", service: "CampusBuddy CRM API", requests: crmRequests.length, faq: faqArticles.length });
});

app.get("/api/requests", (req, res) => res.json(crmRequests));

app.post("/api/requests", (req, res) => {
  const missing = requiredFields(req.body, ["student_id", "student_name", "category", "title", "description", "group_name"]);
  if (missing.length) return res.status(400).json({ message: "Не заполнены обязательные поля", missing });
  const createdAt = now();
  const request = {
    id: requestId(),
    student_id: req.body.student_id,
    student_name: req.body.student_name,
    mentor_id: null,
    category: req.body.category,
    title: req.body.title,
    description: req.body.description,
    group_name: req.body.group_name,
    phone: req.body.phone || "",
    status: "created",
    status_history: [{ status: "created", changed_at: createdAt, changed_by: req.body.student_id, comment: "Заявка создана через API" }],
    messages: [],
    feedback: null,
    created_at: createdAt,
    updated_at: createdAt,
    crm_external_id: null,
    webhook_status: "api_saved"
  };
  crmRequests.push(request);
  res.status(201).json({ message: "Заявка создана и сохранена через API", request });
});


app.patch("/api/requests/:id/crm", (req, res) => {
  const request = crmRequests.find(item => item.id === req.params.id);

  if (!request) {
    return res.status(404).json({ message: "Заявка не найдена" });
  }

  const allowedFields = ["status", "mentor_id", "crm_comment"];
  const now = new Date().toISOString();

  allowedFields.forEach(field => {
    if (Object.prototype.hasOwnProperty.call(req.body, field)) {
      request[field] = req.body[field];
    }
  });

  request.updated_at = now;

  if (Object.prototype.hasOwnProperty.call(req.body, "status")) {
    request.status_history.push({
      status: req.body.status,
      changed_at: now,
      changed_by: "crm_panel",
      comment: "Статус изменен через центр обращений CampusBuddy"
    });
  }

  res.json({
    message: "CRM-поля заявки обновлены",
    request
  });
});

app.get("/api/requests/:id", (req, res) => {
  const request = findRequest(req.params.id);
  if (!request) return res.status(404).json({ message: "Заявка не найдена" });
  res.json(request);
});

app.post("/api/requests/:id/messages", (req, res) => {
  const request = findRequest(req.params.id);
  if (!request) return res.status(404).json({ message: "Заявка не найдена" });
  const missing = requiredFields(req.body, ["sender_id", "sender_name", "text"]);
  if (missing.length) return res.status(400).json({ message: "Не заполнены данные сообщения", missing });
  const sentAt = now();
  request.messages.push({ sender_id: req.body.sender_id, sender_name: req.body.sender_name, text: req.body.text, sent_at: sentAt });
  if (req.body.role === "mentor" && request.status === "created") {
    request.status = "in_progress";
    request.mentor_id = req.body.sender_id;
    request.status_history.push({ status: "in_progress", changed_at: sentAt, changed_by: req.body.sender_id, comment: "Статус автоматически изменен после сообщения наставника" });
  }
  request.updated_at = sentAt;
  res.json({ message: "Сообщение сохранено", request });
});

app.post("/api/requests/:id/complete", (req, res) => {
  const request = findRequest(req.params.id);
  if (!request) return res.status(404).json({ message: "Заявка не найдена" });
  const completedAt = now();
  request.status = "completed";
  request.updated_at = completedAt;
  request.status_history.push({ status: "completed", changed_at: completedAt, changed_by: req.body.user_id, comment: req.body.comment || "Заявка завершена" });
  if (req.body.role === "mentor") {
    request.mentor_id = req.body.user_id;
    request.messages.push({ sender_id: req.body.user_id, sender_name: req.body.user_name || "Наставник", text: "Я завершил чат. Если помощь получена, пожалуйста, оставь оценку.", sent_at: completedAt });
  }
  if (req.body.role === "student") {
    request.messages.push({ sender_id: req.body.user_id, sender_name: req.body.user_name || "Первокурсник", text: "Я завершил чат. Помощь получена.", sent_at: completedAt });
  }
  res.json({ message: "Заявка завершена", request });
});

app.post("/api/requests/:id/feedback", (req, res) => {
  const request = findRequest(req.params.id);
  if (!request) return res.status(404).json({ message: "Заявка не найдена" });
  if (request.status !== "completed") return res.status(400).json({ message: "Оценку можно оставить только после завершения заявки" });
  const createdAt = now();
  request.feedback = { rating: Number(req.body.rating), comment: req.body.comment || "", created_by: req.body.user_id, created_at: createdAt };
  request.updated_at = createdAt;
  request.status_history.push({ status: "completed", changed_at: createdAt, changed_by: req.body.user_id, comment: "Первокурсник оставил оценку помощи" });
  res.json({ message: "Оценка сохранена", request });
});

app.get("/api/faq", (req, res) => res.json(faqArticles));
app.post("/api/faq", (req, res) => {
  const missing = requiredFields(req.body, ["category", "question", "answer", "created_by"]);
  if (missing.length) return res.status(400).json({ message: "Не заполнены обязательные поля FAQ", missing });
  const faq = { id: faqId(), category: req.body.category, question: req.body.question, answer: req.body.answer, created_by: req.body.created_by, created_by_name: req.body.created_by_name || "", created_at: now(), is_default: false };
  faqArticles.push(faq);
  res.status(201).json({ message: "FAQ-запись создана через API", faq });
});
app.delete("/api/faq/:id", (req, res) => {
  const count = faqArticles.length;
  faqArticles = faqArticles.filter(item => item.id !== req.params.id);
  if (faqArticles.length === count) return res.status(404).json({ message: "FAQ-запись не найдена" });
  res.json({ message: "FAQ-запись удалена" });
});

function seedRequests() {
  const seed = [
    { id: "req_demo_1", student_id: "u_student_1", student_name: "Артём Кузнецов", mentor_id: "u_mentor_1", category: "Справки и документы", title: "Справки и документы", description: "Не знаю, куда обращаться за справкой для общежития.", group_name: "ИКИТ-1", phone: "+7 900 000-00-01", status: "completed", status_history: [{ status: "created", changed_at: "2026-06-01T09:00:00.000Z", changed_by: "u_student_1", comment: "Тестовая заявка" }], messages: [{ sender_id: "u_mentor_1", sender_name: "Максим Орлов", text: "Обратись в деканат с паспортом и студенческим.", sent_at: "2026-06-01T09:10:00.000Z" }], feedback: { rating: 5, comment: "Ответ помог", created_at: "2026-06-01T09:20:00.000Z" }, created_at: "2026-06-01T09:00:00.000Z", updated_at: "2026-06-01T09:20:00.000Z", crm_external_id: null, webhook_status: "api_saved" },
    { id: "req_demo_2", student_id: "u_student_1", student_name: "Артём Кузнецов", mentor_id: null, category: "Расписание", title: "Расписание", description: "В чате пишут, что пара перенесена, но в расписании старое время.", group_name: "ИКИТ-1", phone: "+7 900 000-00-02", status: "created", status_history: [{ status: "created", changed_at: "2026-06-02T10:00:00.000Z", changed_by: "u_student_1", comment: "Тестовая заявка" }], messages: [], feedback: null, created_at: "2026-06-02T10:00:00.000Z", updated_at: "2026-06-02T10:00:00.000Z", crm_external_id: null, webhook_status: "api_saved" },
    { id: "req_demo_3", student_id: "u_student_1", student_name: "Артём Кузнецов", mentor_id: "u_mentor_1", category: "Другое", title: "Вопрос по пропуску", description: "Не понимаю, где можно получить временный пропуск.", group_name: "ИКИТ-1", phone: "+7 900 000-00-03", status: "in_progress", status_history: [{ status: "created", changed_at: "2026-06-03T11:00:00.000Z", changed_by: "u_student_1", comment: "Тестовая заявка" }], messages: [{ sender_id: "u_mentor_1", sender_name: "Максим Орлов", text: "Сейчас уточню у куратора.", sent_at: "2026-06-03T11:15:00.000Z" }], feedback: null, created_at: "2026-06-03T11:00:00.000Z", updated_at: "2026-06-03T11:15:00.000Z", crm_external_id: null, webhook_status: "api_saved" }
  ];
  const ids = new Set(crmRequests.map(item => item.id));
  seed.forEach(item => { if (!ids.has(item.id)) crmRequests.push(item); });
}
app.post("/api/seed", (req, res) => { seedRequests(); res.json({ message: "Тестовые данные добавлены", requests: crmRequests }); });
app.post("/api/reset", (req, res) => { crmRequests = []; faqArticles = []; res.json({ message: "Данные очищены" }); });
app.get("*", (req, res) => res.sendFile(path.join(__dirname, "index.html")));
app.listen(PORT, () => console.log(`CampusBuddy CRM API запущен на порту ${PORT}`));
