import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

// Initialize Gemini
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

// API Routes
app.post("/api/parse-livestream", async (req, res) => {
  const { text } = req.body;
  if (!text) {
    return res.status(400).json({ error: "Text is required" });
  }

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Parse the following Vietnamese livestream order text into a JSON object.
      Text: "${text}"
      The output should include:
      - customerPhone (string)
      - customerName (string, optional)
      - items (array of { name: string, quantity: number, price: number })
      - totalAmount (number)
      - notes (string, optional)
      
      Example input: "0912345678 Chị Lan 2 bình trà 500k, 1 chén 50k"
      Example output: { "customerPhone": "0912345678", "customerName": "Chị Lan", "items": [{ "name": "bình trà", "quantity": 2, "price": 250000 }, { "name": "chén", "quantity": 1, "price": 50000 }], "totalAmount": 550000 }`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            customerPhone: { type: Type.STRING },
            customerName: { type: Type.STRING },
            items: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  quantity: { type: Type.NUMBER },
                  price: { type: Type.NUMBER }
                },
                required: ["name", "quantity", "price"]
              }
            },
            totalAmount: { type: Type.NUMBER },
            notes: { type: Type.STRING }
          },
          required: ["customerPhone", "items", "totalAmount"]
        }
      }
    });

    const result = JSON.parse(response.text || "{}");
    res.json(result);
  } catch (error) {
    console.error("Gemini parsing error:", error);
    res.status(500).json({ error: "Failed to parse order text" });
  }
});

// Vite middleware for development
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
