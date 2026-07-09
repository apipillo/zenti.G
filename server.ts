import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import Stripe from "stripe";

// Helper for lazy loading Stripe to avoid crashes if STRIPE_SECRET_KEY is missing
let stripeClient: Stripe | null = null;
function getStripe(): Stripe | null {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) {
    return null;
  }
  if (!stripeClient) {
    stripeClient = new Stripe(key, {
      apiVersion: "2025-01-27" as any,
    });
  }
  return stripeClient;
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API: Healthcheck
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // API: Get Weather via Open-Meteo Proxy (No API Keys leaked in client!)
  app.get("/api/weather", async (req, res) => {
    try {
      const lat = req.query.lat || "19.4326";
      const lon = req.query.lon || "-99.1332";

      const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,weather_code,surface_pressure`;
      const response = await fetch(url);
      
      if (!response.ok) {
        throw new Error("Failed to fetch weather from Open-Meteo");
      }

      const data = await response.json();
      const current = data.current;

      if (!current) {
        return res.status(404).json({ error: "No weather data found" });
      }

      // Map WMO Weather Codes to simple conditions
      // Fog: 45, 48
      // Rain / Storm: 51-67, 80-82, 95-99
      let conditionCode = "clear";
      const rawCode = current.weather_code;

      if ([45, 48].includes(rawCode)) {
        conditionCode = "fog";
      } else if (
        (rawCode >= 51 && rawCode <= 67) || 
        [80, 81, 82].includes(rawCode) || 
        (rawCode >= 95 && rawCode <= 99)
      ) {
        conditionCode = "rain";
      } else if (rawCode > 0 && rawCode <= 3) {
        conditionCode = "cloudy";
      }

      res.json({
        temperature: current.temperature_2m,
        humidity: current.relative_humidity_2m,
        pressure: current.surface_pressure,
        conditionCode,
        rawCode,
      });
    } catch (error: any) {
      console.error("Weather Proxy Error:", error);
      res.status(500).json({ error: error.message || "Internal server error" });
    }
  });

  // API: Create Stripe Checkout Session
  app.post("/api/stripe/create-checkout-session", async (req, res) => {
    try {
      const { userId, email } = req.body;
      if (!userId) {
        return res.status(400).json({ error: "userId is required" });
      }

      const referer = req.headers.referer || `http://localhost:${PORT}/`;
      const successUrl = `${referer.split("?")[0]}?subscription=success&userId=${userId}`;
      const cancelUrl = `${referer.split("?")[0]}?subscription=cancel`;

      const stripe = getStripe();
      if (!stripe) {
        // Safe simulator fallback when STRIPE_SECRET_KEY is missing
        console.warn("STRIPE_SECRET_KEY is not defined. Using simulated Checkout Session.");
        return res.json({
          url: successUrl,
          simulated: true,
        });
      }

      const session = await stripe.checkout.sessions.create({
        payment_method_types: ["card"],
        line_items: [
          {
            price_data: {
              currency: "mxn",
              product_data: {
                name: "Zentinela 360 - Suscripción Táctica Vitalicia",
                description: "Desbloquea Red de Malla BLE, Visor Estelar 3D, Bio-Barómetro y Avatar 3D.",
              },
              unit_amount: 8900, // $89.00 MXN
            },
            quantity: 1,
          },
        ],
        mode: "payment",
        customer_email: email || undefined,
        metadata: {
          userId,
        },
        success_url: successUrl,
        cancel_url: cancelUrl,
      });

      res.json({ url: session.url, simulated: false });
    } catch (error: any) {
      console.error("Stripe Error:", error);
      res.status(500).json({ error: error.message || "Internal payment error" });
    }
  });

  // Vite Integration
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
