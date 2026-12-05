function stripFence(text) {
  return text.trim().replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/```$/, "").trim();
}

export function aiConfigured() {
  return Boolean(process.env.GEMINI_API_KEY);
}

export function modelName() {
  return process.env.GEMINI_MODEL || "gemini-2.5-flash";
}

export async function geminiJson({ system, user }) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    const error = new Error("GEMINI_API_KEY is not configured");
    error.code = "NO_KEY";
    throw error;
  }
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName()}:generateContent`;
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": key,
    },
    signal: AbortSignal.timeout(20000),
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: user }] }],
      generationConfig: {
        temperature: 0.4,
        responseMimeType: "application/json",
      },
    }),
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Gemini responded ${response.status}: ${detail.slice(0, 240)}`);
  }
  const payload = await response.json();
  const text = payload.candidates?.[0]?.content?.parts?.map((part) => part.text || "").join("") || "";
  if (!text) throw new Error("Gemini returned an empty response");
  return JSON.parse(stripFence(text));
}
