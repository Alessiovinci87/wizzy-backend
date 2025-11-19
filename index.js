// backend/index.js
import cors from "cors";
import "dotenv/config";
import express from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";

// ROUTES
import aiRouter from "./routes/ai.js";
import wizzyLessons from "./routes/wizzyLessons.js";

const app = express();

/* -------------------------------------------------------
   ✅ SECURITY / CORS
-------------------------------------------------------- */

// CORS PER MOBILE + WEB + PRODUZIONE
app.use(
  cors({
    origin: "*", // 🔥 in produzione mobile serve aperto
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

// Helmet (CSP off per compatibilità Expo + Render)
app.use(
  helmet({
    contentSecurityPolicy: false,
  })
);

/* -------------------------------------------------------
   🧱 BODY PARSER
-------------------------------------------------------- */
app.use(express.json({ limit: "2mb" }));

/* -------------------------------------------------------
   🛡️ RATE LIMIT (più permissivo)
-------------------------------------------------------- */
app.use(
  "/api/",
  rateLimit({
    windowMs: 1 * 60 * 1000,
    max: 200, // 200 richieste al minuto → perfetto per app
    message: "Troppi tentativi, riprova tra poco!",
  })
);

/* -------------------------------------------------------
   🧠 ROUTES
-------------------------------------------------------- */
app.use("/api/ai", aiRouter);
app.use("/api/ai", wizzyLessons);

/* -------------------------------------------------------
   ❤️ HEALTH CHECK
-------------------------------------------------------- */
app.get("/api/health", (req, res) => {
  res.json({ ok: true, ts: Date.now(), message: "Wizzy is alive! 🪄" });
});

/* -------------------------------------------------------
   🚀 START SERVER (COMPATIBILE RENDER)
-------------------------------------------------------- */
const PORT = process.env.PORT || 3005;

app.listen(PORT, () => {
  console.log(`🪄 Wizzy backend in esecuzione su porta: ${PORT}`);
  console.log(`✨ Modalità: ${process.env.NODE_ENV || "development"}`);
});
