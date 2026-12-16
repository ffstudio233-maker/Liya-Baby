import type { NexFileCategory, NexFileItem } from '../types';

export function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const idx = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const val = bytes / Math.pow(1024, idx);
  return `${val < 10 && idx > 0 ? val.toFixed(1) : Math.round(val)} ${units[idx]}`;
}

export function classifyFileCategory(name: string, mimeType: string): NexFileCategory {
  const lower = name.toLowerCase();
  if (mimeType.startsWith('image/') || /\.(png|jpe?g|gif|webp|svg|bmp)$/.test(lower)) {
    return 'images';
  }
  if (mimeType.startsWith('video/') || /\.(mp4|webm|mov|mkv|avi)$/.test(lower)) {
    return 'videos';
  }
  if (mimeType.startsWith('audio/') || /\.(mp3|wav|ogg|m4a|flac|aac)$/.test(lower)) {
    return 'audio';
  }
  if (
    /\.(html?|css|js|jsx|ts|tsx|java|kt|xml|json|py|md|txt|yml|yaml|sh)$/.test(lower) ||
    mimeType.startsWith('text/')
  ) {
    return 'code';
  }
  if (mimeType === 'application/pdf' || /\.(pdf|docx?|xlsx?|pptx?)$/.test(lower)) {
    return 'documents';
  }
  return 'downloads';
}

export const INITIAL_NEXFILE_ITEMS: NexFileItem[] = [
  {
    id: 'seed-cosmic-html',
    name: 'cosmic_pulse.html',
    category: 'code',
    mimeType: 'text/html',
    size: 1420,
    updatedAt: Date.now() - 1000 * 60 * 18,
    folder: 'Internal Storage/Projects',
    starred: true,
    inSafeFolder: false,
    textContent: `<!DOCTYPE html>
<html>
<head>
  <style>
    body {
      margin: 0; height: 100vh; display: grid; place-items: center;
      background: radial-gradient(circle at center, #08224f, #02060f);
      color: #00f5d4; font-family: system-ui, sans-serif;
    }
    .card {
      padding: 28px 36px; border-radius: 24px;
      background: rgba(14, 29, 43, 0.72);
      border: 1px solid rgba(0, 245, 212, 0.45);
      box-shadow: 0 0 40px rgba(0, 217, 245, 0.2);
      text-align: center;
    }
    h1 { margin: 0 0 8px; font-size: 22px; color: #fff; }
    p { margin: 0; font-size: 14px; color: #9bb0c1; }
  </style>
</head>
<body>
  <div class="card">
    <h1>NexFile HTML Studio</h1>
    <p>Live sandbox preview &amp; code editor</p>
  </div>
</body>
</html>`,
  },
  {
    id: 'seed-liya-notes',
    name: 'liya_assistant_notes.md',
    category: 'code',
    mimeType: 'text/markdown',
    size: 680,
    updatedAt: Date.now() - 1000 * 60 * 45,
    folder: 'Internal Storage/Documents',
    starred: true,
    inSafeFolder: false,
    textContent: `# Liya Baby & NexFile Workspace

- Bilingual Bengali + English cosmic AI assistant
- Voice-reactive Cosmic Orb (Idle, Listening, Thinking, Speaking)
- Memory Vault for persistent context across conversations
- NexFile Explorer with Image, Video, Code/HTML, Audio Visualizer & PIN-locked Safe Folder

Tip: Click "Ask Liya" on any file in NexFile to analyze or edit it directly with AI.`,
  },
  {
    id: 'seed-kotlin-helper',
    name: 'CosmicOrbHelper.ts',
    category: 'code',
    mimeType: 'text/typescript',
    size: 840,
    updatedAt: Date.now() - 1000 * 60 * 120,
    folder: 'Internal Storage/Code',
    starred: false,
    inSafeFolder: false,
    textContent: `export type OrbMode = 'idle' | 'listening' | 'thinking' | 'speaking';

export function getOrbSpeed(mode: OrbMode, audioLevel = 0): number {
  const base =
    mode === 'thinking' ? 0.058 :
    mode === 'speaking' ? 0.044 :
    mode === 'listening' ? 0.030 : 0.014;
  return base + Math.max(0, Math.min(1, audioLevel)) * 0.045;
}`,
  },
  {
    id: 'seed-synth-audio-1',
    name: 'Aurora_Pulse_Ambient.synth',
    category: 'audio',
    mimeType: 'audio/wav',
    size: 3840000,
    updatedAt: Date.now() - 1000 * 60 * 240,
    folder: 'Internal Storage/Music',
    starred: true,
    inSafeFolder: false,
    isSynthSample: true,
  },
  {
    id: 'seed-safe-key',
    name: 'recovery_checklist.txt',
    category: 'code',
    mimeType: 'text/plain',
    size: 310,
    updatedAt: Date.now() - 1000 * 60 * 500,
    folder: 'Safe Folder',
    starred: false,
    inSafeFolder: true,
    textContent: `Safe Folder Private Notes:
1. Default PIN is 1234 (changeable in Safe Folder settings).
2. Move sensitive text, code, or media files here to keep them hidden from main categories.`,
  },
];
