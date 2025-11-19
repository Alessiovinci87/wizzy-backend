import express from "express";
import OpenAI from "openai";
import "dotenv/config";

const router = express.Router();

console.log("➡️ wizzyLessons.js CARICATO");

// =========================================================
// 🔑 INIT OPENAI
// =========================================================
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

// =========================================================
// 📘 JSON SCHEMA per OpenAI
// =========================================================
const lessonSchema = {
  name: "WizzyLesson",
  strict: true,
  schema: {
    type: "object",
    additionalProperties: false,
    required: ["intro", "vocaboli", "quiz", "next_hint"],
    properties: {
      intro: { type: "string" },
      vocaboli: {
        type: "array",
        minItems: 2,
        items: {
          type: "object",
          additionalProperties: false,
          required: ["word", "meaning", "pronunciation", "context"],
          properties: {
            word: { type: "string" },
            meaning: { type: "string" },
            pronunciation: { type: "string" },
            context: { type: "string" }
          }
        }
      },
      quiz: {
        type: "array",
        minItems: 5,
        items: {
          type: "object",
          additionalProperties: false,
          required: ["type", "q", "options", "answer", "hint", "info", "pronunciation"],
          properties: {
            type: { type: "string", enum: ["choice", "fill"] },
            q: { type: "string" },
            options: {
              type: "array",
              minItems: 3,
              maxItems: 4,
              items: { type: "string" }
            },
            answer: { type: "string" },
            hint: { type: "string" },
            info: { type: "string" },
            pronunciation: { type: "string" }
          }
        }
      },
      next_hint: { type: "string" }
    }
  }
};

// =========================================================
// 📘 FALLBACK LEZIONE
// =========================================================
const fallbackLesson = {
  intro:
    "Ben tornato nella scuola di magia! Oggi impariamo colori e animali in modo semplice e divertente!",
  vocaboli: [
    {
      word: "red",
      meaning: "rosso, come il colore delle fragole",
      pronunciation: "rèd",
      context: "Se vedi un fiore rosso acceso, puoi dire che è 'red'."
    },
    {
      word: "cat",
      meaning: "gatto",
      pronunciation: "kæt",
      context: "Il tuo animale domestico che fa 'miao' si dice 'cat'."
    }
  ],
  quiz: [
    {
      type: "choice",
      q: "Come si dice 'rosso' in inglese?",
      options: ["Blue", "Green", "Red"],
      answer: "Red",
      hint: "Pensa al colore del semaforo quando ti devi fermare!",
      info: "'Red' significa rosso.",
      pronunciation: "rèd"
    },
    {
      type: "choice",
      q: "Come si dice 'gatto' in inglese?",
      options: ["Cat", "Dog", "Fish"],
      answer: "Cat",
      hint: "È l'animale che fa miao!",
      info: "'Cat' significa gatto.",
      pronunciation: "kæt"
    }
  ],
  next_hint: "Domani Wizzy ti farà scoprire nuovi vocaboli magici!"
};

// =========================================================
// 🛠️ FUNZIONI UTILI
// =========================================================
const ensureArray = (value) => (Array.isArray(value) ? value : []);

const safeJsonParse = (payload) => {
  try {
    return JSON.parse(payload);
  } catch (err) {
    console.warn("⚠️ JSON parse fallito:", err.message);
    return null;
  }
};

const stringifyLesson = (lesson = {}) => ({
  intro: lesson.intro?.trim() || fallbackLesson.intro,
  vocaboli: ensureArray(lesson.vocaboli).map((v) => ({
    word: v.word?.trim() || "magic",
    meaning: v.meaning?.trim() || "significato non disponibile",
    pronunciation: v.pronunciation?.trim() || "n.d.",
    context: v.context?.trim() || "Esempio non disponibile."
  })),
  quiz: ensureArray(lesson.quiz).map((q) => ({
    type: q.type === "fill" ? "fill" : "choice",
    q: q.q?.trim() || "Domanda non disponibile",
    options: ensureArray(q.options).slice(0, 4),
    answer: q.answer?.trim() || "",
    hint: q.hint?.trim() || "",
    info: q.info?.trim() || "",
    pronunciation: q.pronunciation?.trim() || "n.d."
  })),
  next_hint: lesson.next_hint?.trim() || fallbackLesson.next_hint
});

// =========================================================
// 🔤 Traduttore IT
// =========================================================
async function traduciInItaliano(testo) {
  if (!testo) return testo;

  try {
    const r = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      temperature: 0.2,
      messages: [
        {
          role: "system",
          content:
            "Traduci in italiano in modo semplice e naturale per bambini di 7-10 anni. Mantieni le parole inglesi come vocaboli da imparare."
        },
        { role: "user", content: testo }
      ]
    });

    return r.choices[0]?.message?.content?.trim() || testo;
  } catch (err) {
    console.error("❌ Errore traduzione:", err.message);
    return testo;
  }
}

// =========================================================
// 🇮🇹 Assicura che tutte le frasi siano in italiano
// =========================================================
async function ensureItalian(lesson) {
  const L = { ...lesson };

  L.intro = await traduciInItaliano(L.intro);
  L.next_hint = await traduciInItaliano(L.next_hint);

  L.vocaboli = await Promise.all(
    ensureArray(L.vocaboli).map(async (v) => ({
      ...v,
      meaning: await traduciInItaliano(v.meaning),
      context: await traduciInItaliano(v.context)
    }))
  );

  L.quiz = await Promise.all(
    ensureArray(L.quiz).map(async (q) => ({
      ...q,
      q: await traduciInItaliano(q.q),
      hint: await traduciInItaliano(q.hint),
      info: await traduciInItaliano(q.info),
      options: await Promise.all(ensureArray(q.options).map(traduciInItaliano))
    }))
  );

  return L;
}

// =========================================================
// 🚀 POST /genera-lezione
// =========================================================
router.post("/genera-lezione", async (req, res) => {
  try {
    const {
      materia = "Inglese",
      livello = 1,
      giorno = 1,
      storiaPrecedente = ""
    } = req.body;

    const guard =
      livello <= 3
        ? "Per i livelli 1-3 evita frasi complete in inglese. Usa sempre l'italiano."
        : "Puoi inserire brevi esempi in inglese ma sempre spiegati subito.";

    const messages = [
      {
        role: "system",
        content: `
Sei Wizzy, un maestro magico che parla SEMPRE in italiano.
Genera una lezione per bambini 7–10 anni.
Formato obbligatorio: JSON conforme allo schema fornito.
${guard}
        `
      },
      {
        role: "user",
        content: `
Crea la lezione ${giorno} di ${materia}, livello ${livello}.
Storia precedente: ${storiaPrecedente || "nessuna"}.
Regole:
- Introduzione in italiano
- 2+ vocaboli con spiegazioni e contesto in italiano
- almeno 5 domande quiz
- pronuncia semplificata sempre
- output SOLO JSON senza testo extra.
        `
      }
    ];

    const result = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      temperature: 0.5,
      response_format: { type: "json_schema", json_schema: lessonSchema },
      messages
    });

    const raw = result.choices[0]?.message?.content?.trim() || "";
    const parsed = safeJsonParse(raw) || fallbackLesson;

    let cleaned = stringifyLesson(parsed);
    cleaned = await ensureItalian(cleaned);

    cleaned.quiz = cleaned.quiz.length > 0 ? cleaned.quiz : fallbackLesson.quiz;

    res.json({
      ok: true,
      materia,
      livello,
      giorno,
      lezione: cleaned
    });
  } catch (err) {
    console.error("❌ Errore generazione:", err);
    res.status(500).json({
      ok: false,
      lezione: fallbackLesson
    });
  }
});

export default router;
