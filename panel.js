const express = require("express");
const webpush = require("web-push");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const app = express();
const PORT = process.env.PORT || 3000;
const CLIENT_PORT = process.env.CLIENT_PORT || 3001;
const VAPID_PATH = path.join(__dirname, "vapid.json");
const SUBS_PATH = path.join(__dirname, "subscriptions.json");
const LINKS_PATH = path.join(__dirname, "links.json");
const TOKEN_PATH = path.join(__dirname, "token.json");

app.use(express.json());

function loadJson(filePath, fallback) {
  if (fs.existsSync(filePath)) {
    return JSON.parse(fs.readFileSync(filePath, "utf-8"));
  }
  const data = typeof fallback === "function" ? fallback() : fallback;
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
  return data;
}

function saveJson(filePath, data) {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
}

function loadVapidKeys() {
  return loadJson(VAPID_PATH, () => webpush.generateVAPIDKeys());
}

function loadSubscriptions() {
  return loadJson(SUBS_PATH, {});
}

function saveSubscriptions(subs) {
  saveJson(SUBS_PATH, subs);
}

function loadLinks() {
  return loadJson(LINKS_PATH, {});
}

function saveLinks(links) {
  saveJson(LINKS_PATH, links);
}

function loadToken() {
  return loadJson(TOKEN_PATH, () => ({ token: crypto.randomBytes(32).toString("hex") }));
}

function findByDeviceId(subs, deviceId) {
  for (const [id, sub] of Object.entries(subs)) {
    if (sub.device_id === deviceId) return id;
  }
  return null;
}

function genCode() {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  let code = "";
  for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

const vapidKeys = loadVapidKeys();
const { token: API_TOKEN } = loadToken();

webpush.setVapidDetails(
  "mailto:" + (process.env.VAPID_EMAIL || "admin@example.com"),
  vapidKeys.publicKey,
  vapidKeys.privateKey
);

function auth(req, res, next) {
  const header = req.headers.authorization;
  if (!header || header !== "Bearer " + API_TOKEN) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  next();
}

app.get("/api/vapidPublicKey", (req, res) => {
  res.json({ publicKey: vapidKeys.publicKey });
});

app.get("/api/token", (req, res) => {
  res.json({ token: API_TOKEN });
});

app.post("/api/link", auth, (req, res) => {
  const { device_id } = req.body;
  if (!device_id) {
    return res.status(400).json({ error: "device_id is required" });
  }

  const links = loadLinks();
  for (const [code, link] of Object.entries(links)) {
    if (link.device_id === device_id) {
      const base = req.protocol + "://" + req.hostname + ":" + CLIENT_PORT;
      return res.json({ code, url: base + "/" + code, device_id });
    }
  }

  let code = genCode();
  while (links[code]) code = genCode();

  links[code] = { device_id, created: new Date().toISOString() };
  saveLinks(links);

  const base = req.protocol + "://" + req.hostname + ":" + CLIENT_PORT;
  res.json({ code, url: base + "/" + code, device_id });
});

app.get("/api/links", auth, (req, res) => {
  const links = loadLinks();
  const base = req.protocol + "://" + req.hostname + ":" + CLIENT_PORT;
  res.json(
    Object.entries(links).map(([code, link]) => ({
      code,
      url: base + "/" + code,
      device_id: link.device_id,
      created: link.created || null,
    }))
  );
});

app.delete("/api/link/:code", auth, (req, res) => {
  const links = loadLinks();
  if (!links[req.params.code]) {
    return res.status(404).json({ error: "not found" });
  }
  delete links[req.params.code];
  saveLinks(links);
  res.json({ ok: true });
});

app.get("/api/subscriptions", auth, (req, res) => {
  const subs = loadSubscriptions();
  res.json(
    Object.entries(subs).map(([id, sub]) => ({
      id,
      device_id: sub.device_id || null,
      created: sub.created || null,
    }))
  );
});

app.delete("/api/subscribe/:id", auth, (req, res) => {
  const subs = loadSubscriptions();
  if (!subs[req.params.id]) {
    return res.status(404).json({ error: "not found" });
  }
  delete subs[req.params.id];
  saveSubscriptions(subs);
  res.json({ ok: true });
});

app.post("/api/send", auth, async (req, res) => {
  const { title, body, icon, url, deviceId } = req.body;
  if (!title || !body) {
    return res.status(400).json({ error: "title and body are required" });
  }

  const payload = JSON.stringify({ title, body, icon: icon || "", url: url || "" });
  const subs = loadSubscriptions();
  const ids = deviceId
    ? [findByDeviceId(subs, deviceId)].filter(Boolean)
    : Object.keys(subs);

  const results = [];
  for (const id of ids) {
    const sub = subs[id];
    if (!sub) {
      results.push({ id, device_id: deviceId, status: "not_found" });
      continue;
    }
    try {
      await webpush.sendNotification(sub, payload);
      results.push({ id, device_id: sub.device_id, status: "sent" });
    } catch (err) {
      if (err.statusCode === 404 || err.statusCode === 410) {
        delete subs[id];
        results.push({ id, status: "removed_stale" });
      } else {
        results.push({ id, status: "error", message: err.message });
      }
    }
  }
  saveSubscriptions(subs);
  res.json({ results });
});

app.listen(PORT, () => {
  console.log("=================================");
  console.log(" WebPush API Server");
  console.log(" Port: " + PORT);
  console.log(" API Token: " + API_TOKEN);
  console.log("=================================");
});
