// Zentinela 360 - Tactical Service Worker
const CACHE_NAME = "zentinela-cache-v1";
const ASSETS_TO_CACHE = [
  "/",
  "/index.html",
  "/logo.svg",
  "/manifest.json"
];

// User coordinates: default to CDMX
let userCoords = { lat: 19.4326, lon: -99.1332 };

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS_TO_CACHE);
    })
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

// Cache falling back to network
self.addEventListener("fetch", (event) => {
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse;
      }
      return fetch(event.request);
    })
  );
});

// Listen to coordinate updates from client
self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SET_COORDS") {
    userCoords = event.data.coords;
    console.log("[SW] Updated user coordinates to:", userCoords);
  }
});

// Haversine formula
function calculateHaversine(lat1, lon1, lat2, lon2) {
  const R = 6371; // Earth's radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c; // Distance in km
}

// Notify all active clients
function notifyClients(quake, distance) {
  self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
    clients.forEach((client) => {
      client.postMessage({
        type: "SEISMIC_ALERT",
        quake: {
          mag: quake.properties.mag,
          place: quake.properties.place,
          time: quake.properties.time,
          distance: Math.round(distance)
        }
      });
    });
  });
}

// Trigger native notification
function triggerNotification(quake, distance) {
  const mag = quake.properties.mag;
  const place = quake.properties.place;

  self.registration.showNotification("⚠️ ¡ALERTA SÍSMICA DETECTADA! ⚠️", {
    body: `Sismo M ${mag} en ${place}. Distancia estimada: ${Math.round(distance)} km de tu ubicación. ¡EVACÚA INMEDIATAMENTE!`,
    icon: "/logo.svg",
    vibrate: [500, 100, 500, 100, 500, 100, 800],
    tag: "seismic-emergency",
    renotify: true,
    requireInteraction: true,
    data: {
      url: "/"
    }
  });
}

// USGS Earthquake Feed Poller (Runs in background every 30 seconds)
setInterval(async () => {
  try {
    const response = await fetch("https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_hour.geojson");
    if (!response.ok) return;

    const data = await response.json();
    if (!data || !data.features) return;

    // Check last earthquakes
    data.features.forEach((quake) => {
      const mag = quake.properties.mag;
      const place = quake.properties.place;
      const coords = quake.geometry.coordinates; // [longitude, latitude, depth]
      
      if (!place || !coords) return;

      // Condition: Mexico in place OR close, and Magnitude >= 5.0
      // We can also check if place includes "Mexico" or "mex"
      const isMexico = place.toLowerCase().includes("mexico") || place.toLowerCase().includes("mx");
      
      if (isMexico && mag >= 5.0) {
        const quakeLat = coords[1];
        const quakeLon = coords[0];
        const distance = calculateHaversine(userCoords.lat, userCoords.lon, quakeLat, quakeLon);

        // If sismo is within 1000 km, it's highly relevant. If within 500 km, extremely critical
        if (distance < 1000) {
          triggerNotification(quake, distance);
          notifyClients(quake, distance);
        }
      }
    });
  } catch (error) {
    console.error("[SW] Error fetching USGS feed:", error);
  }
}, 30000); // 30 seconds interval
