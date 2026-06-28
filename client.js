const express = require("express");
const webpush = require("web-push");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const app = express();
const PORT = process.env.CLIENT_PORT || 3001;
const VAPID_PATH = path.join(__dirname, "vapid.json");
const SUBS_PATH = path.join(__dirname, "subscriptions.json");
const LINKS_PATH = path.join(__dirname, "links.json");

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

function findByDeviceId(subs, deviceId) {
  for (const [id, sub] of Object.entries(subs)) {
    if (sub.device_id === deviceId) return id;
  }
  return null;
}

const vapidKeys = loadVapidKeys();
webpush.setVapidDetails(
  "mailto:" + (process.env.VAPID_EMAIL || "admin@example.com"),
  vapidKeys.publicKey,
  vapidKeys.privateKey
);

app.get("/vapidPublicKey", (req, res) => {
  res.json({ publicKey: vapidKeys.publicKey });
});

app.post("/subscribe", (req, res) => {
  const { endpoint, keys, device_id } = req.body;
  if (!endpoint || !keys || !device_id) {
    return res.status(400).json({ error: "endpoint, keys, device_id required" });
  }
  const subs = loadSubscriptions();

  const existing = findByDeviceId(subs, device_id);
  if (existing) {
    subs[existing] = { endpoint, keys, device_id, created: subs[existing].created || new Date().toISOString() };
    saveSubscriptions(subs);
    return res.json({ id: existing, device_id });
  }

  const id = crypto.randomUUID();
  subs[id] = { endpoint, keys, device_id, created: new Date().toISOString() };
  saveSubscriptions(subs);
  console.log("[CLIENT] Subscribed: " + device_id);
  res.json({ id, device_id });
});

app.get("/", (req, res) => {
  res.send("ok");
});

app.get("/:code", (req, res) => {
  const links = loadLinks();
  const link = links[req.params.code];
  if (!link) {
    return res.status(404).send("Link not found or expired");
  }
  let html = fs.readFileSync(path.join(__dirname, "public", "client.html"), "utf-8");
  html = html.replace("DEVICE_ID_PLACEHOLDER", link.device_id);
  res.send(html);
});

app.listen(PORT, () => {
  console.log("[CLIENT] Subscribe server: http://localhost:" + PORT);
});
