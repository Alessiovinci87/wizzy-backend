import express from "express";
import OpenAI from "openai";
import "dotenv/config";

const router = express.Router();

console.log("➡️ ai.js CARICATO");

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

const bannedRegex =
  /(arma|violenza|morte|sesso|drog|alcol|odio|razz|suicid|autolesion|politica|religion)/i;

router.post("/ask", async (req, res) => {
  try {
    const { message = "", age = 8, history = [] } = req.body;

    if (bannedRegex.test(message)) {
      return res.json({
        reply:
          "Eh-eh! Wizzy non parla di questi argomenti. Scegliamo qualcosa di allegro e adatto alla scuola! 🌟",
      });
    }

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      temperature: 0.7,
      max_tokens: 200,
      messages: [
        {
          role: "system",
          content: `Sei Wizzy, un maghetto gentile per bambini di ${age} anni.`,
        },
        { role: "user", content: message },
      ],
    });

    const reply =
      completion.choices?.[0]?.message?.content?.trim() ||
      "La magia oggi fa i capricci! Proviamo con un'altra domanda ✨";

    res.json({ reply });
  } catch (err) {
    console.error("AI ERROR:", err);
    res.status(500).json({
      reply: "Oh-oh! La magia si è incantata. Riproviamo tra poco! ✨",
    });
  }
});

export default router;
