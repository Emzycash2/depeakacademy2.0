import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { readJson, writeJson, ensureDataFiles } from "./storage.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const app = express();
const PORT = process.env.PORT || 3000;

const dataDir = path.join(__dirname, "..", "data");
const studentsFile = path.join(dataDir, "students.json");
const settingsFile = path.join(dataDir, "settings.json");
const metaFile = path.join(dataDir, "meta.json");
const resultsFile = path.join(dataDir, "results.json");

await ensureDataFiles({ studentsFile, settingsFile, metaFile, resultsFile });

app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }
  next();
});

app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "..")));

function nowIso() {
  return new Date().toISOString();
}

async function nextStudentId() {
  const meta = await readJson(metaFile, { studentCounter: 1000, idPrefix: "STU", idPadding: 4 });
  const settings = await readJson(settingsFile, {});
  const year = new Date().getFullYear();
  const next = Number(meta.studentCounter || 1000) + 1;
  meta.studentCounter = next;
  if (typeof settings.idPrefix === "string" && settings.idPrefix.trim()) {
    meta.idPrefix = settings.idPrefix.trim();
  }
  if (Number.isFinite(Number(settings.idPadding))) {
    meta.idPadding = Number(settings.idPadding);
  }
  await writeJson(metaFile, meta);
  const padding = Number.isFinite(Number(meta.idPadding)) ? Number(meta.idPadding) : 4;
  return `${meta.idPrefix || "STU"}-${year}-${String(next).padStart(padding, "0")}`;
}

async function generateAdmissionNo() {
  const students = await readJson(studentsFile, []);
  const existing = new Set(students.map((s) => s.admissionNo).filter(Boolean));
  const prefix = "PAK";
  for (let i = 0; i < 50; i += 1) {
    const code = `${prefix}${String(Math.floor(1000 + Math.random() * 9000))}`;
    if (!existing.has(code)) return code;
  }
  const fallback = `${prefix}${Date.now().toString().slice(-4)}`;
  return fallback;
}

function normalizeStudent(input, { studentId, admissionNo, registrationDate }) {
  return {
    studentId,
    admissionNo,
    registrationDate,
    status: input.status || "Active",
    firstName: input.firstName || "",
    middleName: input.middleName || "",
    lastName: input.lastName || "",
    dateOfBirth: input.dateOfBirth || "",
    sex: input.sex || "",
    stateOfOrigin: input.stateOfOrigin || "",
    religion: input.religion || "",
    class: input.class || "",
    telNo: input.telNo || "",
    emailAddress: input.emailAddress || "",
    contactAddress: input.contactAddress || "",
    previousSchool: input.previousSchool || "",
    nextOfKin: input.nextOfKin || "",
    nextOfKinPhone: input.nextOfKinPhone || "",
    healthCondition: input.healthCondition || "",
    parentSignature: input.parentSignature || "",
    signatureDate: input.signatureDate || ""
  };
}

app.get("/api/health", (req, res) => {
  res.json({ ok: true, time: nowIso() });
});

app.get("/api/students", async (req, res) => {
  const students = await readJson(studentsFile, []);
  const sorted = [...students].sort((a, b) => (b.registrationDate || "").localeCompare(a.registrationDate || ""));
  const limit = Number(req.query.limit || 0);
  res.json(limit > 0 ? sorted.slice(0, limit) : sorted);
});

app.post("/api/students", async (req, res) => {
  const settings = await readJson(settingsFile, {});
  if (settings.allowRegistrations === false) {
    res.status(403).json({ error: "Registrations are currently disabled" });
    return;
  }
  const students = await readJson(studentsFile, []);
  const studentId = await nextStudentId();
  const admissionNo = await generateAdmissionNo();
  const registrationDate = nowIso();
  const student = normalizeStudent(req.body || {}, { studentId, admissionNo, registrationDate });
  students.push(student);
  await writeJson(studentsFile, students);
  res.status(201).json(student);
});

app.get("/api/students/:studentId", async (req, res) => {
  const students = await readJson(studentsFile, []);
  const student = students.find((item) => item.studentId === req.params.studentId);
  if (!student) {
    res.status(404).json({ error: "Student not found" });
    return;
  }
  res.json(student);
});

app.put("/api/students/:studentId", async (req, res) => {
  const students = await readJson(studentsFile, []);
  const index = students.findIndex((item) => item.studentId === req.params.studentId);
  if (index === -1) {
    res.status(404).json({ error: "Student not found" });
    return;
  }
  const existing = students[index];
  const updated = {
    ...existing,
    ...req.body,
    studentId: existing.studentId,
    registrationDate: existing.registrationDate,
    admissionNo: existing.admissionNo
  };
  students[index] = updated;
  await writeJson(studentsFile, students);
  res.json(updated);
});

app.delete("/api/students/:studentId", async (req, res) => {
  const students = await readJson(studentsFile, []);
  const next = students.filter((item) => item.studentId !== req.params.studentId);
  if (next.length === students.length) {
    res.status(404).json({ error: "Student not found" });
    return;
  }
  await writeJson(studentsFile, next);
  res.json({ success: true });
});

app.get("/api/settings", async (req, res) => {
  const settings = await readJson(settingsFile, {});
  res.json(settings);
});

app.put("/api/settings", async (req, res) => {
  const current = await readJson(settingsFile, {});
  const next = { ...current, ...req.body, updatedAt: nowIso() };
  await writeJson(settingsFile, next);
  if (typeof req.body.idPrefix === "string") {
    const meta = await readJson(metaFile, { studentCounter: 1000, idPrefix: "STU" });
    meta.idPrefix = req.body.idPrefix || "STU";
    if (Number.isFinite(Number(req.body.idPadding))) {
      meta.idPadding = Number(req.body.idPadding);
    }
    await writeJson(metaFile, meta);
  }
  res.json(next);
});

app.get("/api/dashboard", async (req, res) => {
  const students = await readJson(studentsFile, []);
  const total = students.length;
  const active = students.filter((s) => s.status === "Active").length;
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
  const newThisMonth = students.filter((s) => (s.registrationDate || "") >= monthStart).length;

  const byClass = {};
  const byGender = { Male: 0, Female: 0, Other: 0, Unknown: 0 };

  students.forEach((student) => {
    const cls = student.class || "Unassigned";
    byClass[cls] = (byClass[cls] || 0) + 1;
    const genderKey = student.sex || "Unknown";
    if (byGender[genderKey] === undefined) {
      byGender[genderKey] = 1;
    } else {
      byGender[genderKey] += 1;
    }
  });

  res.json({ total, active, newThisMonth, byClass, byGender });
});

app.get("/api/results", async (req, res) => {
  const results = await readJson(resultsFile, []);
  const { admissionNo, session, term } = req.query;
  let filtered = results;
  if (admissionNo) {
    filtered = filtered.filter((item) => item.admissionNo === admissionNo);
  }
  if (session) {
    filtered = filtered.filter((item) => item.session === session);
  }
  if (term) {
    filtered = filtered.filter((item) => item.term === term);
  }
  res.json(filtered);
});

app.put("/api/results", async (req, res) => {
  const payload = req.body || {};
  const required = ["admissionNo", "session", "term"];
  const missing = required.filter((key) => !payload[key]);
  if (missing.length) {
    res.status(400).json({ error: `Missing fields: ${missing.join(", ")}` });
    return;
  }

  const results = await readJson(resultsFile, []);
  const index = results.findIndex(
    (item) =>
      item.admissionNo === payload.admissionNo &&
      item.session === payload.session &&
      item.term === payload.term
  );

  const next = {
    admissionNo: payload.admissionNo,
    name: payload.name || "",
    class: payload.class || "",
    term: payload.term,
    session: payload.session,
    position: payload.position || "",
    subjects: Array.isArray(payload.subjects) ? payload.subjects : [],
    average: payload.average ?? "",
    remark: payload.remark ?? ""
  };

  if (index === -1) {
    results.push(next);
  } else {
    results[index] = { ...results[index], ...next };
  }

  await writeJson(resultsFile, results);
  res.json(next);
});

app.listen(PORT, () => {
  console.log(`Depeak Academy server running on http://localhost:${PORT}`);
});
