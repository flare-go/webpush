self.addEventListener("push", function (event) {
  var data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    try { data = { title: "Notification", body: event.data ? event.data.text() : "" }; } catch (e2) { data = { title: "Notification", body: "" }; }
  }
  var options = {
    body: data.body || "No content",
    icon: data.icon || "/icon.png",
    badge: "/badge.png",
    vibrate: [200, 100, 200],
    data: { url: data.url || "/" },
  };
  event.waitUntil(self.registration.showNotification(data.title || "Notification", options));
});

self.addEventListener("notificationclick", function (event) {
  event.notification.close();
  var url = "/";
  try {
    if (event.notification.data && event.notification.data.url) url = event.notification.data.url;
  } catch (e) {}
  event.waitUntil(clients.openWindow(url));
});
