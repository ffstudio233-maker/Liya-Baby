import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const ALLOWED_MODELS = new Set(['gemini-4-hydrogen', 'gemini-3.5-flash-lite']);

interface ChatAttachmentInput {
  name: string;
  mimeType: string;
  dataBase64?: string;
  textContent?: string;
}

interface ChatHistoryTurn {
  role: 'user' | 'model';
  text: string;
}

interface ChatRequestBody {
  model?: string;
  prompt?: string;
  history?: ChatHistoryTurn[];
  attachments?: ChatAttachmentInput[];
  memoryNotes?: string[];
  userName?: string;
  webSearch?: boolean;
  voicePersona?: string;
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function buildSystemInstruction(body: ChatRequestBody): string {
  const userName = body.userName?.trim() || 'Friend';
  const notes = (body.memoryNotes ?? []).filter((n) => n.trim().length > 0);
  const lines = [
    'You are Liya Baby, an intelligent, warm, and capable bilingual AI assistant (fluent in Bengali and English).',
    `Address the user naturally as ${userName} when appropriate.`,
    'Be concise, helpful, accurate, and friendly. Use clean Markdown formatting for code blocks, lists, and headings.',
    'If the user speaks or writes in Bengali, respond naturally in Bengali; if in English, respond in English; if mixed, match their natural style.',
  ];
  if (body.voicePersona) {
    lines.push(`Voice persona style: ${body.voicePersona}.`);
  }
  if (notes.length > 0) {
    lines.push('User Memory Vault (important facts to remember):');
    for (const note of notes.slice(0, 20)) {
      lines.push(`- ${note}`);
    }
  }
  return lines.join('\n');
}

function buildInteractionInput(body: ChatRequestBody) {
  const history = (body.history ?? []).slice(-16);
  const currentParts: Array<
    | { type: 'text'; text: string }
    | { type: 'image'; mime_type: string; data: string }
    | { type: 'document'; mime_type: string; data: string }
  > = [];

  for (const att of body.attachments ?? []) {
    if (att.mimeType.startsWith('image/') && att.dataBase64) {
      currentParts.push({
        type: 'image',
        mime_type: att.mimeType,
        data: att.dataBase64,
      });
    } else if (att.mimeType === 'application/pdf' && att.dataBase64) {
      currentParts.push({
        type: 'document',
        mime_type: 'application/pdf',
        data: att.dataBase64,
      });
    } else if (att.textContent) {
      currentParts.push({
        type: 'text',
        text: `[Attached file: ${att.name}]\n\`\`\`\n${att.textContent.slice(0, 24000)}\n\`\`\``,
      });
    }
  }

  const promptText = (body.prompt ?? '').trim();
  if (promptText) {
    currentParts.push({ type: 'text', text: promptText });
  } else if (currentParts.length > 0) {
    currentParts.push({ type: 'text', text: 'Please analyze the attached file(s).' });
  }

  if (history.length === 0) {
    return currentParts.length === 1 && currentParts[0].type === 'text'
      ? currentParts[0].text
      : currentParts;
  }

  const turns = history
    .filter((h) => h.text.trim().length > 0)
    .map((h) => ({
      role: h.role,
      content: [{ type: 'text' as const, text: h.text }],
    }));

  turns.push({
    role: 'user' as const,
    content: currentParts as Array<{ type: 'text'; text: string }>,
  });

  return turns;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      app: 'Liya Baby & NexFile',
      hasApiKey: Boolean(process.env.GEMINI_API_KEY?.trim()),
    });
  });

  app.post('/api/chat', async (req, res) => {
    const body = (req.body ?? {}) as ChatRequestBody;
    const requestedModel = (body.model ?? 'gemini-4-hydrogen').trim();
    const model = ALLOWED_MODELS.has(requestedModel) ? requestedModel : 'gemini-4-hydrogen';

    if (!body.prompt?.trim() && (!body.attachments || body.attachments.length === 0)) {
      res.status(400).json({ error: 'Prompt or attachment is required.' });
      return;
    }

    let ai: GoogleGenAI;
    try {
      ai = getAiClient();
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Server configuration error' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const sendEvent = (payload: Record<string, unknown>) => {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    };

    try {
      const stream = await ai.interactions.create({
        model,
        input: buildInteractionInput(body) as never,
        system_instruction: buildSystemInstruction(body),
        tools: body.webSearch ? [{ type: 'google_search' }] : undefined,
        stream: true,
        store: false,
      });

      const sourcesMap = new Map<string, { url: string; title?: string }>();

      for await (const event of stream) {
        if (event.event_type === 'step.delta' && event.delta?.type === 'text' && event.delta.text) {
          sendEvent({ type: 'delta', text: event.delta.text });
        } else if (event.event_type === 'interaction.completed') {
          const steps = event.interaction?.steps ?? [];
          for (const step of steps) {
            if (step.type === 'model_output') {
              for (const block of step.content ?? []) {
                if (block.type === 'text') {
                  for (const ann of block.annotations ?? []) {
                    if (ann.type === 'url_citation' && ann.url && !sourcesMap.has(ann.url)) {
                      sourcesMap.set(ann.url, { url: ann.url, title: ann.title });
                    }
                  }
                }
              }
            }
          }
        }
      }

      if (sourcesMap.size > 0) {
        sendEvent({ type: 'sources', sources: Array.from(sourcesMap.values()) });
      }
      sendEvent({ type: 'done', model });
      res.end();
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Failed to communicate with Gemini API.';
      sendEvent({ type: 'error', error: message });
      res.end();
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Liya Baby & NexFile server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
