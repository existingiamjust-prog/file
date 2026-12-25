const path = require("path");
const express = require("express");
const { GoogleGenAI } = require("@google/genai");

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "";
const SHEET_URL = process.env.GOOGLE_SHEET_WEBAPP_URL || "";
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

app.use(express.json());
app.use(express.static(__dirname));

// Form Page (/)
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

// Submit API: AI Summary + Save to Google Sheet
app.post("/api/submit", async (req, res) => {
  try {
    const name = String(req.body.name || "").trim();
    const email = String(req.body.email || "").trim();
    const choice = String(req.body.choice || "").trim();
    const message = String(req.body.message || "").trim();

    if (!name || !email || !choice || !message) {
      return res.status(400).json({ error: "Please fill out all required fields." });
    }

    let summary = "Summary unavailable (AI fallback).";
    try {
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: `Summarize this school event registration in 1 to 2 concise sentences:\nName: ${name}\nEvent: ${choice}\nMessage: ${message}`
      });
      if (response.text && response.text.trim()) {
        summary = response.text.trim();
      }
    } catch (err) {
      console.error("AI error, saving response anyway:", err);
    }

    if (!SHEET_URL) {
      return res.status(500).json({ error: "Google Sheet URL is not configured." });
    }

    const sheetRes = await fetch(SHEET_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, choice, message, summary })
    });

    if (!sheetRes.ok) {
      return res.status(502).json({ error: "Failed to save response to Google Sheet." });
    }

    return res.json({ ok: true, summary });
  } catch (err) {
    console.error("Submit error:", err);
    return res.status(500).json({ error: "Server error while submitting." });
  }
});

// Admin Page (/admin)
app.get("/admin", (req, res) => {
  res.type("html").send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Admin Panel</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0; font-family: system-ui, -apple-system, sans-serif;
      background: #f8fafc; color: #0f172a; padding: 24px 16px;
    }
    .card {
      max-width: 1100px; margin: 0 auto; background: #fff;
      border: 1px solid #e2e8f0; border-radius: 16px; padding: 28px;
      box-shadow: 0 1px 3px rgba(0,0,0,0.06);
    }
    .top { display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 20px; }
    h1 { margin: 0; font-size: 1.6rem; }
    a.btn-link {
      text-decoration: none; color: #334155; border: 1px solid #cbd5e1;
      padding: 6px 12px; border-radius: 8px; font-size: 0.875rem;
    }
    input, button { padding: 10px 12px; border-radius: 8px; font-size: 0.92rem; }
    input { border: 1px solid #cbd5e1; }
    button { border: 0; background: #0f172a; color: #fff; font-weight: 600; cursor: pointer; }
    .toolbar { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 16px; }
    .badge { background: #eff6ff; color: #1e3a8a; font-weight: 700; padding: 8px 14px; border-radius: 8px; font-size: 0.9rem; }
    .table-wrap { overflow-x: auto; border: 1px solid #e2e8f0; border-radius: 12px; }
    table { width: 100%; border-collapse: collapse; font-size: 0.88rem; }
    th, td { padding: 12px; text-align: left; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
    th { background: #f1f5f9; font-size: 0.75rem; text-transform: uppercase; color: #475569; }
    .err { color: #b91c1c; font-size: 0.88rem; margin-top: 8px; }
  </style>
</head>
<body>
  <div class="card">
    <div class="top">
      <div>
        <h1>Admin Panel</h1>
        <div style="color:#64748b;font-size:0.88rem;">View responses and AI summaries</div>
      </div>
      <a class="btn-link" href="/">Back to Form</a>
    </div>

    <div id="loginBox" style="max-width:340px;">
      <label for="pass" style="display:block;font-weight:600;margin-bottom:6px;font-size:0.88rem;">Admin Password</label>
      <input id="pass" type="password" placeholder="Enter password" style="width:100%;margin-bottom:10px;" />
      <button id="loginBtn" type="button" style="width:100%;">Unlock Admin Panel</button>
      <div id="loginErr" class="err"></div>
    </div>

    <div id="panelBox" style="display:none;">
      <div class="toolbar">
        <div id="countBadge" class="badge">Total Responses: 0</div>
        <input id="searchInput" type="search" placeholder="Search responses or summaries..." style="min-width:260px;" />
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Name</th>
              <th>Email</th>
              <th>Choice</th>
              <th>Message</th>
              <th>AI Summary</th>
            </tr>
          </thead>
          <tbody id="rowsBody"></tbody>
        </table>
      </div>
    </div>
  </div>

  <script>
    const loginBox = document.getElementById("loginBox");
    const panelBox = document.getElementById("panelBox");
    const passInput = document.getElementById("pass");
    const loginBtn = document.getElementById("loginBtn");
    const loginErr = document.getElementById("loginErr");
    const countBadge = document.getElementById("countBadge");
    const searchInput = document.getElementById("searchInput");
    const rowsBody = document.getElementById("rowsBody");

    let allRecords = [];

    function esc(s) {
      return String(s || "").replace(/[&<>"']/g, (m) => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
      }[m]));
    }

    function renderRows() {
      const q = searchInput.value.trim().toLowerCase();
      const filtered = q
        ? allRecords.filter((r) =>
            [r.name, r.email, r.choice, r.message, r.summary].join(" ").toLowerCase().includes(q)
          )
        : allRecords;

      if (!filtered.length) {
        rowsBody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:#64748b;padding:20px;">No matching responses found.</td></tr>';
        return;
      }

      rowsBody.innerHTML = filtered.map((r) => `
        <tr>
          <td style="white-space:nowrap;color:#64748b;">${esc(r.date)}</td>
          <td><strong>${esc(r.name)}</strong></td>
          <td>${esc(r.email)}</td>
          <td>${esc(r.choice)}</td>
          <td>${esc(r.message)}</td>
          <td>${esc(r.summary)}</td>
        </tr>
      `).join("");
    }

    loginBtn.addEventListener("click", async () => {
      loginErr.textContent = "";
      loginBtn.disabled = true;
      loginBtn.textContent = "Checking...";
      try {
        const res = await fetch("/api/admin", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ password: passInput.value })
        });
        const data = await res.json();
        if (!res.ok) {
          loginErr.textContent = data.error || "Access denied.";
        } else {
          allRecords = data.records || [];
          countBadge.textContent = "Total Responses: " + allRecords.length;
          loginBox.style.display = "none";
          panelBox.style.display = "block";
          renderRows();
        }
      } catch {
        loginErr.textContent = "Network error.";
      } finally {
        loginBtn.disabled = false;
        loginBtn.textContent = "Unlock Admin Panel";
      }
    });

    searchInput.addEventListener("input", renderRows);
  </script>
</body>
</html>`);
});

// Admin API
app.post("/api/admin", async (req, res) => {
  try {
    const { password } = req.body || {};
    if (!ADMIN_PASSWORD || password !== ADMIN_PASSWORD) {
      return res.status(401).json({ error: "Invalid password." });
    }
    if (!SHEET_URL) {
      return res.status(500).json({ error: "Google Sheet URL is not configured." });
    }

    const sheetRes = await fetch(SHEET_URL, { cache: "no-store" });
    if (!sheetRes.ok) {
      return res.status(502).json({ error: "Could not load responses from Google Sheet." });
    }

    const data = await sheetRes.json();
    return res.json({ records: data.records || [] });
  } catch (err) {
    console.error("Admin error:", err);
    return res.status(500).json({ error: "Server error." });
  }
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
