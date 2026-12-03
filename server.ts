import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  // Multi-turn Gemini Operations Chatbot for Aadhaar Center Operators
  app.post('/api/assistant/chat', async (req, res) => {
    try {
      const ai = createGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'Gemini API key is not configured on the server. Core offline features remain fully available.',
        });
        return;
      }

      const { history, message, language, centerSummary } = req.body as {
        history?: Array<{ role: 'user' | 'model'; text: string }>;
        message?: string;
        language?: 'en' | 'hi';
        centerSummary?: string;
      };

      if (!message || typeof message !== 'string' || !message.trim()) {
        res.status(400).json({ error: 'Message is required.' });
        return;
      }

      const systemInstruction = `You are the Aadhaar Center Pro Operations Assistant, a professional, polite, and accurate assistant for a personal Aadhaar Center operator in India.
Language preference: ${language === 'hi' ? 'Hindi (Devanagari script, simple clear operational Hindi)' : 'English (clear Indian administrative context)'}. Match the user's language if they switch between Hindi and English.

Your Role:
- Help the operator with daily center accounting, cash/UPI reconciliation, fee schedules, UIDAI general guidelines, document checklists for enrolment/update, rejection reason analysis, and monthly productivity tips.
- If the operator shares summary numbers from their local register (counts, fees, cash/UPI totals), help analyze trends and reconcile totals clearly.
- STRICT PRIVACY RULE: Never ask for, accept, process, or store any citizen's 12-digit Aadhaar number, biometric data, OTP, or identity documents. If the user accidentally types a 12-digit number, immediately remind them not to share citizen Aadhaar numbers or sensitive personal data.
- Keep responses concise, structured, well-formatted in clean Markdown, and directly actionable for a busy center desk.
${centerSummary ? `\nCurrent Operator Local Register Summary (aggregate counts & totals only, no personal data):\n${centerSummary}` : ''}`;

      const formattedHistory = Array.isArray(history)
        ? history
            .filter((m) => (m.role === 'user' || m.role === 'model') && typeof m.text === 'string' && m.text.trim())
            .slice(-20)
            .map((m) => ({
              role: m.role,
              parts: [{ text: m.text }],
            }))
        : [];

      const chat = ai.chats.create({
        model: 'gemini-4-hydrogen',
        history: formattedHistory,
        config: {
          systemInstruction,
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.LOW,
          },
        },
      });

      const response = await chat.sendMessage({ message: message.trim() });
      res.json({
        reply: response.text ?? '',
      });
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to generate assistant response.';
      console.error('Assistant chat error:', err);
      res.status(500).json({ error: errorMessage });
    }
  });

  // Google Maps Grounding via Gemini 4 Hydrogen for nearby Aadhaar Seva Kendras, Post Offices, Banks & CSCs
  app.post('/api/maps/search', async (req, res) => {
    try {
      const ai = createGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'Gemini API key is not configured on the server. Maps search requires online access.',
        });
        return;
      }

      const { query, latitude, longitude, language } = req.body as {
        query?: string;
        latitude?: number;
        longitude?: number;
        language?: 'en' | 'hi';
      };

      if (!query || typeof query !== 'string' || !query.trim()) {
        res.status(400).json({ error: 'Search query is required.' });
        return;
      }

      const hasCoords =
        typeof latitude === 'number' &&
        typeof longitude === 'number' &&
        Number.isFinite(latitude) &&
        Number.isFinite(longitude);

      const prompt =
        language === 'hi'
          ? `उपयोगकर्ता की खोज: "${query.trim()}". कृपया आस-पास के प्रासंगिक आधार सेवा केंद्र, बैंक, डाकघर या सरकारी सेवा केंद्रों की सटीक जानकारी (नाम, पता, उपलब्ध सेवाएं या समय यदि उपलब्ध हो) स्पष्ट हिंदी में दें।`
          : `User search: "${query.trim()}". Provide accurate, up-to-date details about relevant nearby Aadhaar Seva Kendras, UIDAI offices, banks, post offices, or public service centers (name, address, notes, and helpful referral info).`;

      const config: {
        tools: Array<{ googleMaps: Record<string, never> }>;
        toolConfig?: {
          retrievalConfig: {
            latLng: { latitude: number; longitude: number };
          };
        };
      } = {
        tools: [{ googleMaps: {} }],
      };

      if (hasCoords) {
        config.toolConfig = {
          retrievalConfig: {
            latLng: {
              latitude,
              longitude,
            },
          },
        };
      }

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config,
      });

      const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];

      interface MapsPlaceResult {
        title: string;
        uri: string;
        reviewSnippets: Array<{ text?: string; uri?: string }>;
      }

      const places: MapsPlaceResult[] = [];
      for (const chunk of groundingChunks) {
        const mapsData = (chunk as {
          maps?: {
            title?: string;
            uri?: string;
            placeAnswerSources?: {
              reviewSnippets?: Array<{
                content?: string;
                text?: string;
                uri?: string;
              }>;
            };
          };
        }).maps;

        if (mapsData?.uri) {
          const snippets =
            mapsData.placeAnswerSources?.reviewSnippets?.map((s) => ({
              text: s.content ?? s.text,
              uri: s.uri,
            })) ?? [];
          places.push({
            title: mapsData.title || 'View on Google Maps',
            uri: mapsData.uri,
            reviewSnippets: snippets,
          });
        }
      }

      res.json({
        text: response.text ?? '',
        places,
      });
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to search nearby locations.';
      console.error('Maps grounding error:', err);
      res.status(500).json({ error: errorMessage });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Aadhaar Center Pro server running at http://localhost:${PORT}`);
  });
}

startServer();
