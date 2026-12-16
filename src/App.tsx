import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AudioWaveform,
  Brain,
  Check,
  Copy,
  Download,
  FolderOpen,
  Globe,
  Menu,
  MessageSquare,
  Mic,
  MicOff,
  Paperclip,
  Plus,
  Search,
  Send,
  Settings,
  Sliders,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  AppWorkspace,
  ChatAttachment,
  ChatMessage,
  ChatModelId,
  ChatSession,
  NexFileItem,
  OrbState,
} from './types';
import { CosmicOrb } from './components/CosmicOrb';
import { MarkdownMessage } from './components/MarkdownMessage';
import {
  MemoryVaultModal,
  ModelVoiceModal,
  QuickPromptsModal,
  SettingsProfileModal,
} from './components/LiyaDialogs';
import { NexFileWorkspace } from './components/NexFileWorkspace';
import { INITIAL_NEXFILE_ITEMS } from './data/nexfileSeed';

const STORAGE_KEYS = {
  CHATS: 'liya_baby_chats_v1',
  MEMORIES: 'liya_baby_memories_v1',
  PREFS: 'liya_baby_prefs_v1',
  NEXFILES: 'nexfile_items_v1',
};

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  const win = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function App() {
  const savedPrefs = useMemo(
    () =>
      loadJson<{
        userName?: string;
        model?: ChatModelId;
        voice?: string;
        webSearch?: boolean;
        autoSpeak?: boolean;
      }>(STORAGE_KEYS.PREFS, {}),
    []
  );

  const [workspace, setWorkspace] = useState<AppWorkspace>('liya');
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [userName, setUserName] = useState(savedPrefs.userName || 'Friend');
  const [activeModel, setActiveModel] = useState<ChatModelId>(
    savedPrefs.model === 'gemini-3.5-flash-lite' ? 'gemini-3.5-flash-lite' : 'gemini-4-hydrogen'
  );
  const [activeVoice, setActiveVoice] = useState(savedPrefs.voice || 'Aoede');
  const [webSearch, setWebSearch] = useState(Boolean(savedPrefs.webSearch));
  const [autoSpeak, setAutoSpeak] = useState(Boolean(savedPrefs.autoSpeak));

  const [memories, setMemories] = useState<string[]>(() =>
    loadJson<string[]>(STORAGE_KEYS.MEMORIES, [])
  );
  const [sessions, setSessions] = useState<ChatSession[]>(() =>
    loadJson<ChatSession[]>(STORAGE_KEYS.CHATS, [])
  );
  const [activeSessionId, setActiveSessionId] = useState<string | null>(() => {
    const existing = loadJson<ChatSession[]>(STORAGE_KEYS.CHATS, []);
    return existing[0]?.id ?? null;
  });

  const [nexFiles, setNexFiles] = useState<NexFileItem[]>(() =>
    loadJson<NexFileItem[]>(STORAGE_KEYS.NEXFILES, INITIAL_NEXFILE_ITEMS)
  );

  const [prompt, setPrompt] = useState('');
  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  const [drawerSearch, setDrawerSearch] = useState('');
  const [orbState, setOrbState] = useState<OrbState>('idle');
  const [micLevel, setMicLevel] = useState(0);
  const [aiAudioLevel, setAiAudioLevel] = useState(0);
  const [isStreaming, setIsStreaming] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const [activeModal, setActiveModal] = useState<
    'prompts' | 'memory' | 'model' | 'settings' | null
  >(null);

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const micTimerRef = useRef<number | null>(null);
  const aiPulseTimerRef = useRef<number | null>(null);

  const activeSession = useMemo(
    () => sessions.find((s) => s.id === activeSessionId) ?? null,
    [sessions, activeSessionId]
  );

  const filteredSessions = useMemo(() => {
    const q = drawerSearch.trim().toLowerCase();
    if (!q) return sessions;
    return sessions.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.messages.some((m) => m.text.toLowerCase().includes(q))
    );
  }, [drawerSearch, sessions]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEYS.PREFS,
        JSON.stringify({ userName, model: activeModel, voice: activeVoice, webSearch, autoSpeak })
      );
    } catch {
      // ignore storage errors
    }
  }, [userName, activeModel, activeVoice, webSearch, autoSpeak]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.MEMORIES, JSON.stringify(memories));
    } catch {
      // ignore storage errors
    }
  }, [memories]);

  useEffect(() => {
    try {
      const compactSessions = sessions.slice(0, 30).map((s) => ({
        ...s,
        messages: s.messages.map((m) => ({
          ...m,
          attachments: m.attachments?.map((a) => ({
            id: a.id,
            name: a.name,
            mimeType: a.mimeType,
            size: a.size,
          })),
        })),
      }));
      localStorage.setItem(STORAGE_KEYS.CHATS, JSON.stringify(compactSessions));
    } catch {
      // ignore quota exceeded
    }
  }, [sessions]);

  useEffect(() => {
    try {
      const persistable = nexFiles.map((f) =>
        f.dataUrl && f.dataUrl.length > 350_000 ? { ...f, dataUrl: undefined } : f
      );
      localStorage.setItem(STORAGE_KEYS.NEXFILES, JSON.stringify(persistable));
    } catch {
      // ignore quota exceeded
    }
  }, [nexFiles]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeSession?.messages.length, isStreaming]);

  useEffect(() => {
    return () => {
      if (micTimerRef.current) clearInterval(micTimerRef.current);
      if (aiPulseTimerRef.current) clearInterval(aiPulseTimerRef.current);
      window.speechSynthesis?.cancel();
    };
  }, []);

  const showToast = (msg: string) => {
    setStatusNotice(msg);
    window.setTimeout(() => {
      setStatusNotice((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  const stopSpeechOutput = () => {
    window.speechSynthesis?.cancel();
    if (aiPulseTimerRef.current) {
      clearInterval(aiPulseTimerRef.current);
      aiPulseTimerRef.current = null;
    }
    setAiAudioLevel(0);
    setSpeakingMsgId(null);
    if (!isStreaming && !isListening) setOrbState('idle');
  };

  const speakText = (msgId: string, text: string) => {
    if (!('speechSynthesis' in window)) {
      showToast('Speech playback is not supported in this browser.');
      return;
    }
    if (speakingMsgId === msgId) {
      stopSpeechOutput();
      return;
    }

    stopSpeechOutput();
    const cleaned = text.replace(/```[\s\S]*?```/g, ' code block ').replace(/[*#`_]/g, '');
    const utter = new SpeechSynthesisUtterance(cleaned);
    const hasBengali = /[\u0980-\u09FF]/.test(cleaned);
    utter.lang = hasBengali ? 'bn-BD' : 'en-US';
    utter.rate = 1.02;

    utter.onstart = () => {
      setSpeakingMsgId(msgId);
      setOrbState('speaking');
      aiPulseTimerRef.current = window.setInterval(() => {
        setAiAudioLevel(0.25 + Math.random() * 0.65);
      }, 110);
    };
    utter.onend = () => {
      stopSpeechOutput();
    };
    utter.onerror = () => {
      stopSpeechOutput();
    };

    window.speechSynthesis.speak(utter);
  };

  const stopDictation = () => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    recognitionRef.current = null;
    if (micTimerRef.current) {
      clearInterval(micTimerRef.current);
      micTimerRef.current = null;
    }
    setMicLevel(0);
    setIsListening(false);
    if (!isStreaming) setOrbState('idle');
  };

  const toggleDictation = (autoSubmitOnEnd = false) => {
    if (isListening) {
      stopDictation();
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      showToast('Voice dictation requires a browser supporting Web Speech Recognition.');
      return;
    }

    stopSpeechOutput();
    const rec = new Ctor();
    rec.lang = /[\u0980-\u09FF]/.test(prompt) ? 'bn-BD' : 'en-US';
    rec.interimResults = true;
    rec.continuous = false;

    let latestTranscript = '';
    const baseText = prompt.trim() ? `${prompt.trim()} ` : '';

    rec.onresult = (event) => {
      let combined = '';
      for (let i = 0; i < event.results.length; i++) {
        combined += event.results[i][0].transcript;
      }
      latestTranscript = combined.trim();
      setPrompt(baseText + latestTranscript);
    };

    rec.onerror = () => {
      stopDictation();
    };

    rec.onend = () => {
      stopDictation();
      if (autoSubmitOnEnd && latestTranscript.trim()) {
        void sendMessage(baseText + latestTranscript);
      }
    };

    recognitionRef.current = rec;
    setIsListening(true);
    setOrbState('listening');
    micTimerRef.current = window.setInterval(() => {
      setMicLevel(0.2 + Math.random() * 0.55);
    }, 100);
    rec.start();
  };

  const handleAttachFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const remaining = 6 - attachments.length;
    if (remaining <= 0) {
      showToast('Maximum 6 attachments per message.');
      return;
    }
    const chosen = Array.from(fileList).slice(0, remaining);
    const nextAttachments: ChatAttachment[] = [];

    for (const file of chosen) {
      const mime = file.type || 'application/octet-stream';
      const isText =
        mime.startsWith('text/') ||
        /\.(txt|md|json|js|ts|tsx|jsx|html|css|java|kt|py|xml|yml|yaml)$/.test(
          file.name.toLowerCase()
        );
      if (isText) {
        const textContent = await file.text();
        nextAttachments.push({
          id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: file.name,
          mimeType: mime,
          size: file.size,
          textContent,
        });
      } else {
        const dataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result ?? ''));
          reader.readAsDataURL(file);
        });
        const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : '';
        nextAttachments.push({
          id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: file.name,
          mimeType: mime,
          size: file.size,
          dataBase64: base64,
          previewUrl: mime.startsWith('image/') ? dataUrl : undefined,
        });
      }
    }

    setAttachments((prev) => [...prev, ...nextAttachments]);
  };

  const startNewChat = () => {
    if (isStreaming) abortRef.current?.abort();
    stopSpeechOutput();
    setActiveSessionId(null);
    setAttachments([]);
    setPrompt('');
    setDrawerOpen(false);
    setWorkspace('liya');
  };

  const stopStreaming = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsStreaming(false);
    setOrbState('idle');
  };

  const sendMessage = async (overridePrompt?: string) => {
    const textToSend = (overridePrompt ?? prompt).trim();
    if ((!textToSend && attachments.length === 0) || isStreaming) return;

    if (isListening) stopDictation();
    stopSpeechOutput();

    const currentAttachments = [...attachments];
    setPrompt('');
    setAttachments([]);

    let targetSessionId = activeSessionId;
    const userMsgId = `u-${Date.now()}`;
    const aiMsgId = `m-${Date.now() + 1}`;

    const userMessage: ChatMessage = {
      id: userMsgId,
      role: 'user',
      text: textToSend || `Attached ${currentAttachments.map((a) => a.name).join(', ')}`,
      timestamp: Date.now(),
      attachments: currentAttachments,
    };

    const placeholderAi: ChatMessage = {
      id: aiMsgId,
      role: 'model',
      text: '',
      timestamp: Date.now(),
      isStreaming: true,
    };

    const priorHistory =
      activeSession?.messages
        .filter((m) => !m.isError && m.text.trim().length > 0)
        .map((m) => ({ role: m.role, text: m.text })) ?? [];

    if (!targetSessionId) {
      targetSessionId = `chat-${Date.now()}`;
      const newSession: ChatSession = {
        id: targetSessionId,
        title: (textToSend || currentAttachments[0]?.name || 'New Chat').slice(0, 42),
        createdAt: Date.now(),
        updatedAt: Date.now(),
        messages: [userMessage, placeholderAi],
      };
      setSessions((prev) => [newSession, ...prev]);
      setActiveSessionId(targetSessionId);
    } else {
      setSessions((prev) =>
        prev.map((s) =>
          s.id === targetSessionId
            ? {
                ...s,
                updatedAt: Date.now(),
                messages: [...s.messages, userMessage, placeholderAi],
              }
            : s
        )
      );
    }

    setIsStreaming(true);
    setOrbState('thinking');

    const controller = new AbortController();
    abortRef.current = controller;

    let finalReplyText = '';

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          model: activeModel,
          prompt: textToSend,
          history: priorHistory,
          attachments: currentAttachments.map((a) => ({
            name: a.name,
            mimeType: a.mimeType,
            dataBase64: a.dataBase64,
            textContent: a.textContent,
          })),
          memoryNotes: memories,
          userName,
          webSearch,
          voicePersona: activeVoice,
        }),
      });

      if (!response.ok || !response.body) {
        const errBody = await response.json().catch(() => ({ error: 'Request failed' }));
        throw new Error(errBody.error || `HTTP ${response.status}`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop() ?? '';

        for (const chunk of events) {
          const line = chunk
            .split('\n')
            .find((l) => l.startsWith('data: '));
          if (!line) continue;
          const payload = JSON.parse(line.slice(6)) as {
            type: 'delta' | 'sources' | 'done' | 'error';
            text?: string;
            sources?: Array<{ url: string; title?: string }>;
            error?: string;
          };

          if (payload.type === 'delta' && payload.text) {
            finalReplyText += payload.text;
            setOrbState('speaking');
            setAiAudioLevel(0.35 + Math.random() * 0.4);
            const snapshot = finalReplyText;
            setSessions((prev) =>
              prev.map((s) =>
                s.id === targetSessionId
                  ? {
                      ...s,
                      messages: s.messages.map((m) =>
                        m.id === aiMsgId ? { ...m, text: snapshot } : m
                      ),
                    }
                  : s
              )
            );
          } else if (payload.type === 'sources' && payload.sources) {
            const sources = payload.sources;
            setSessions((prev) =>
              prev.map((s) =>
                s.id === targetSessionId
                  ? {
                      ...s,
                      messages: s.messages.map((m) =>
                        m.id === aiMsgId ? { ...m, sources } : m
                      ),
                    }
                  : s
              )
            );
          } else if (payload.type === 'error') {
            throw new Error(payload.error || 'Gemini streaming error');
          }
        }
      }

      setSessions((prev) =>
        prev.map((s) =>
          s.id === targetSessionId
            ? {
                ...s,
                messages: s.messages.map((m) =>
                  m.id === aiMsgId
                    ? {
                        ...m,
                        text: finalReplyText || 'No text returned.',
                        isStreaming: false,
                      }
                    : m
                ),
              }
            : s
        )
      );

      if (autoSpeak && finalReplyText.trim()) {
        speakText(aiMsgId, finalReplyText);
      } else {
        setAiAudioLevel(0);
        setOrbState('idle');
      }
    } catch (err: unknown) {
      if ((err as { name?: string })?.name === 'AbortError') {
        setSessions((prev) =>
          prev.map((s) =>
            s.id === targetSessionId
              ? {
                  ...s,
                  messages: s.messages.map((m) =>
                    m.id === aiMsgId
                      ? {
                          ...m,
                          text: finalReplyText || '(Generation stopped)',
                          isStreaming: false,
                        }
                      : m
                  ),
                }
              : s
          )
        );
      } else {
        const message = err instanceof Error ? err.message : 'Something went wrong.';
        setSessions((prev) =>
          prev.map((s) =>
            s.id === targetSessionId
              ? {
                  ...s,
                  messages: s.messages.map((m) =>
                    m.id === aiMsgId
                      ? { ...m, text: message, isError: true, isStreaming: false }
                      : m
                  ),
                }
              : s
          )
        );
      }
      setAiAudioLevel(0);
      setOrbState('idle');
    } finally {
      setIsStreaming(false);
      abortRef.current = null;
    }
  };

  const exportCurrentChat = () => {
    if (!activeSession) return;
    const lines = [`=== Liya Baby Conversation: ${activeSession.title} ===\n`];
    for (const m of activeSession.messages) {
      lines.push(`${m.role === 'user' ? userName : 'Liya Baby'}:\n${m.text}\n`);
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeSession.title.replace(/[^a-z0-9]+/gi, '_') || 'liya_chat'}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const statusLabel =
    orbState === 'listening'
      ? 'LIYA BABY • LISTENING'
      : orbState === 'thinking'
        ? 'LIYA BABY • THINKING'
        : orbState === 'speaking'
          ? 'LIYA BABY • SPEAKING'
          : 'LIYA BABY • READY';

  return (
    <div className="relative flex h-dvh w-full overflow-hidden bg-black text-white">
      {/* Cosmic Radial Bottom Glow */}
      <div
        className="pointer-events-none fixed inset-x-0 bottom-0 h-80 z-0"
        style={{
          background:
            workspace === 'liya'
              ? 'radial-gradient(ellipse 80% 100% at 50% 100%, rgba(26, 117, 255, 0.42), rgba(12, 65, 165, 0.16) 45%, rgba(0,0,0,0) 75%)'
              : 'radial-gradient(ellipse 80% 100% at 50% 100%, rgba(0, 245, 212, 0.14), rgba(0,0,0,0) 70%)',
        }}
      />

      {/* Slide-out Navigation Drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/65 backdrop-blur-sm lg:hidden"
          onClick={() => setDrawerOpen(false)}
        />
      )}

      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 w-76 shrink-0 flex flex-col border-r border-white/10 transition-transform duration-200 ${
          drawerOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
        style={{
          background: 'linear-gradient(180deg, #000000 0%, #040B16 55%, #0A2244 100%)',
        }}
      >
        <div className="p-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img src="/liya-icon.png" alt="Liya Baby" className="w-8 h-8 rounded-xl" />
            <span className="text-lg font-bold tracking-wide text-white">Liya Baby</span>
          </div>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            className="lg:hidden p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-4 pb-3">
          <div className="flex items-center gap-2 h-10 px-3 rounded-xl bg-white/5 border border-white/10">
            <Search className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              type="text"
              value={drawerSearch}
              onChange={(e) => setDrawerSearch(e.target.value)}
              placeholder="Search chats..."
              className="flex-1 bg-transparent text-sm text-white placeholder:text-slate-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="px-3 space-y-1">
          <button
            type="button"
            onClick={() => setActiveModal('memory')}
            className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-white/10 text-sm text-slate-100 transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-3">
              <Brain className="w-4 h-4 text-cyan-300" />
              Memory Vault
            </span>
            {memories.length > 0 && (
              <span className="text-xs px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-200">
                {memories.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveModal('model')}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-white/10 text-sm text-slate-100 transition-colors cursor-pointer"
          >
            <Sliders className="w-4 h-4 text-emerald-300" />
            <span className="truncate">
              {activeModel} • {activeVoice}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setWorkspace('nexfile');
              setDrawerOpen(false);
            }}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-white/10 text-sm text-[#00F5D4] transition-colors cursor-pointer"
          >
            <FolderOpen className="w-4 h-4" />
            <span>NexFile Explorer</span>
          </button>
        </div>

        <div className="mx-4 my-3 h-px bg-white/10" />

        <div className="flex-1 overflow-y-auto px-3 space-y-1">
          {filteredSessions.length === 0 ? (
            <div className="px-3 py-6 text-xs text-slate-500 text-center">
              No saved conversations yet.
            </div>
          ) : (
            filteredSessions.map((s) => {
              const isSelected = s.id === activeSessionId && workspace === 'liya';
              return (
                <div
                  key={s.id}
                  className={`group flex items-center justify-between gap-2 px-3 py-2 rounded-xl transition-colors ${
                    isSelected ? 'bg-cyan-500/15 border border-cyan-400/30' : 'hover:bg-white/5'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setActiveSessionId(s.id);
                      setWorkspace('liya');
                      setDrawerOpen(false);
                    }}
                    className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="text-xs sm:text-sm text-slate-200 truncate">{s.title}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSessions((prev) => prev.filter((item) => item.id !== s.id));
                      if (activeSessionId === s.id) setActiveSessionId(null);
                    }}
                    className="opacity-60 group-hover:opacity-100 p-1 rounded hover:text-rose-400 cursor-pointer"
                    aria-label="Delete chat"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div className="p-4 flex items-center gap-2.5 border-t border-white/10">
          <button
            type="button"
            onClick={startNewChat}
            className="flex-1 h-11 rounded-full bg-gradient-to-r from-[#00D9F5] to-[#00F5A0] text-[#050910] font-bold text-sm hover:opacity-95 transition-opacity cursor-pointer"
          >
            + New Chat
          </button>
          <button
            type="button"
            onClick={() => setActiveModal('settings')}
            className="w-11 h-11 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 flex items-center justify-center text-slate-200 cursor-pointer"
            title="Settings"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="relative z-10 flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="flex items-center justify-between gap-3 px-4 py-3 border-b border-white/5">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden w-9 h-9 rounded-full bg-white/10 border border-white/15 flex items-center justify-center text-white cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <span className="text-[11px] font-bold tracking-[0.08em] text-white/65 truncate hidden sm:inline">
              {workspace === 'liya' ? statusLabel : 'NEXFILE • STORAGE & MEDIA'}
            </span>
          </div>

          {/* Workspace Switcher: Liya Baby <-> NexFile */}
          <div className="flex items-center p-1 rounded-full bg-white/10 border border-white/15">
            <button
              type="button"
              onClick={() => setWorkspace('liya')}
              className={`px-3.5 py-1 rounded-full text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                workspace === 'liya'
                  ? 'bg-gradient-to-r from-[#2D82FF] to-[#00D9F5] text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              Liya Baby
            </button>
            <button
              type="button"
              onClick={() => setWorkspace('nexfile')}
              className={`px-3.5 py-1 rounded-full text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                workspace === 'nexfile'
                  ? 'bg-gradient-to-r from-[#00F5D4] to-[#39FF14] text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <FolderOpen className="w-3.5 h-3.5" />
              NexFile
            </button>
          </div>

          <div className="flex items-center gap-2">
            {workspace === 'liya' && activeSession && (
              <button
                type="button"
                onClick={exportCurrentChat}
                className="w-9 h-9 rounded-full bg-white/10 border border-white/15 flex items-center justify-center text-slate-200 hover:bg-white/15 cursor-pointer"
                title="Export chat"
              >
                <Download className="w-4 h-4" />
              </button>
            )}
            {workspace === 'liya' && (
              <button
                type="button"
                onClick={startNewChat}
                className="w-9 h-9 rounded-full bg-white/10 border border-white/15 flex items-center justify-center text-slate-200 hover:bg-white/15 cursor-pointer"
                title="New chat"
              >
                <Plus className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setActiveModal('settings')}
              className="w-9 h-9 rounded-full bg-white/10 border border-white/15 flex items-center justify-center text-sm font-bold text-[#00F5A0] cursor-pointer"
              title="Profile & Settings"
            >
              {userName.charAt(0).toUpperCase()}
            </button>
          </div>
        </header>

        {statusNotice && (
          <div className="mx-auto mt-2 px-4 py-1.5 rounded-full bg-cyan-500/20 border border-cyan-400/40 text-xs text-cyan-100">
            {statusNotice}
          </div>
        )}

        {workspace === 'nexfile' ? (
          <NexFileWorkspace
            files={nexFiles}
            onAddFiles={(items) => setNexFiles((prev) => [...items, ...prev])}
            onUpdateFile={(id, patch) =>
              setNexFiles((prev) => prev.map((f) => (f.id === id ? { ...f, ...patch } : f)))
            }
            onDeleteFile={(id) => setNexFiles((prev) => prev.filter((f) => f.id !== id))}
            onSendToLiya={(att) => {
              setAttachments((prev) => [...prev.slice(0, 5), att]);
              setWorkspace('liya');
              setPrompt((p) => p || `Please analyze ${att.name}`);
            }}
          />
        ) : (
          <div className="flex-1 flex flex-col min-h-0">
            {/* Hero Orb or Active Messages */}
            {!activeSession || activeSession.messages.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center px-6 text-center">
                <CosmicOrb
                  state={orbState}
                  micLevel={micLevel}
                  aiAudioLevel={aiAudioLevel}
                  size={200}
                  onClick={() => toggleDictation(true)}
                />
                <p className="mt-3 text-sm text-[#DAE6FA]/70">
                  {isListening ? 'Listening... tap orb to stop' : `Hello ${userName}`}
                </p>
                <h1 className="mt-2 text-2xl sm:text-3xl font-bold text-white leading-tight">
                  How can I help
                  <br />
                  you today?
                </h1>
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4">
                <div className="max-w-3xl mx-auto space-y-4">
                  {/* Compact status orb at top of active conversation when speaking/listening/thinking */}
                  {orbState !== 'idle' && (
                    <div className="flex justify-center py-1">
                      <CosmicOrb
                        state={orbState}
                        micLevel={micLevel}
                        aiAudioLevel={aiAudioLevel}
                        size={76}
                        onClick={() => {
                          if (isListening) stopDictation();
                          else if (speakingMsgId) stopSpeechOutput();
                        }}
                      />
                    </div>
                  )}

                  {activeSession.messages.map((msg) => {
                    const isUser = msg.role === 'user';
                    return (
                      <div
                        key={msg.id}
                        className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`max-w-[88%] sm:max-w-[78%] px-4 py-3 border ${
                            isUser
                              ? 'rounded-t-[20px] rounded-bl-[20px] rounded-br-[6px] border-[#64B4FF]/35 bg-gradient-to-br from-[#2D82FF]/30 to-[#00D9F5]/20'
                              : msg.isError
                                ? 'rounded-t-[20px] rounded-br-[20px] rounded-bl-[6px] border-rose-500/40 bg-rose-950/40 text-rose-200'
                                : 'rounded-t-[20px] rounded-br-[20px] rounded-bl-[6px] border-white/10 bg-[#101A2D]/75'
                          }`}
                        >
                          {msg.attachments && msg.attachments.length > 0 && (
                            <div className="flex flex-wrap gap-2 mb-2">
                              {msg.attachments.map((att) =>
                                att.previewUrl ? (
                                  <img
                                    key={att.id}
                                    src={att.previewUrl}
                                    alt={att.name}
                                    className="w-28 h-28 object-cover rounded-xl border border-white/15"
                                  />
                                ) : (
                                  <span
                                    key={att.id}
                                    className="px-2.5 py-1 rounded-lg bg-white/10 text-xs text-cyan-200"
                                  >
                                    {att.name}
                                  </span>
                                )
                              )}
                            </div>
                          )}

                          {isUser ? (
                            <p className="text-[14.5px] leading-relaxed whitespace-pre-wrap text-white">
                              {msg.text}
                            </p>
                          ) : msg.isStreaming && !msg.text ? (
                            <div className="flex items-center gap-2 text-xs text-cyan-300 py-1">
                              <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
                              Liya Baby is thinking...
                            </div>
                          ) : (
                            <MarkdownMessage text={msg.text} />
                          )}

                          {msg.sources && msg.sources.length > 0 && (
                            <div className="mt-3 pt-2 border-t border-white/10 flex flex-wrap gap-1.5">
                              {msg.sources.map((src) => (
                                <a
                                  key={src.url}
                                  href={src.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-cyan-500/15 border border-cyan-400/30 text-[11px] text-cyan-200 hover:bg-cyan-500/25"
                                >
                                  <Globe className="w-3 h-3" />
                                  <span className="truncate max-w-[180px]">
                                    {src.title || new URL(src.url).hostname}
                                  </span>
                                </a>
                              ))}
                            </div>
                          )}

                          {!isUser && !msg.isStreaming && !msg.isError && msg.text && (
                            <div className="mt-2 pt-1.5 flex items-center gap-2 text-slate-400">
                              <button
                                type="button"
                                onClick={async () => {
                                  await navigator.clipboard.writeText(msg.text).catch(() => undefined);
                                  setCopiedMsgId(msg.id);
                                  setTimeout(() => setCopiedMsgId(null), 1500);
                                }}
                                className="p-1 rounded hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                                title="Copy response"
                              >
                                {copiedMsgId === msg.id ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => speakText(msg.id, msg.text)}
                                className="p-1 rounded hover:text-cyan-300 hover:bg-white/10 transition-colors cursor-pointer"
                                title={speakingMsgId === msg.id ? 'Stop speaking' : 'Read aloud'}
                              >
                                {speakingMsgId === msg.id ? (
                                  <VolumeX className="w-3.5 h-3.5 text-cyan-300" />
                                ) : (
                                  <Volume2 className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                  <div ref={chatEndRef} />
                </div>
              </div>
            )}

            {/* Quick Feature Bar + Attachments + Glass Input Pill */}
            <div className="w-full max-w-3xl mx-auto px-4 pb-4 pt-1 space-y-2">
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setWebSearch((v) => !v)}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-bold shrink-0 inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                    webSearch
                      ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200'
                      : 'bg-white/5 border-white/10 text-[#9DB4D0] hover:bg-white/10'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5" />
                  Web Search: {webSearch ? 'ON' : 'OFF'}
                </button>

                <button
                  type="button"
                  onClick={() => toggleDictation(false)}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-bold shrink-0 inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                    isListening
                      ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                      : 'bg-white/5 border-white/10 text-[#00F5A0] hover:bg-white/10'
                  }`}
                >
                  {isListening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                  {isListening ? 'Listening...' : 'Dictate'}
                </button>

                <button
                  type="button"
                  onClick={() => setActiveModal('model')}
                  className="px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-xs font-bold text-[#00D9F5] hover:bg-white/10 shrink-0 cursor-pointer"
                >
                  {activeModel.replace('gemini-', 'G')}
                </button>

                <button
                  type="button"
                  onClick={() => setActiveModal('prompts')}
                  className="px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-xs font-bold text-[#EAF2F8] hover:bg-white/10 shrink-0 cursor-pointer"
                >
                  Prompts
                </button>

                <button
                  type="button"
                  onClick={() => setAutoSpeak((v) => !v)}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-bold shrink-0 inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                    autoSpeak
                      ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                      : 'bg-white/5 border-white/10 text-slate-400 hover:bg-white/10'
                  }`}
                >
                  {autoSpeak ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                  Speaker: {autoSpeak ? 'ON' : 'OFF'}
                </button>
              </div>

              {attachments.length > 0 && (
                <div className="flex items-center gap-2 overflow-x-auto py-1">
                  {attachments.map((att) => (
                    <div
                      key={att.id}
                      className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#0E1D2B] border border-cyan-400/30 text-xs text-cyan-100 shrink-0"
                    >
                      {att.previewUrl && (
                        <img
                          src={att.previewUrl}
                          alt={att.name}
                          className="w-6 h-6 rounded object-cover"
                        />
                      )}
                      <span className="max-w-[140px] truncate">{att.name}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setAttachments((prev) => prev.filter((item) => item.id !== att.id))
                        }
                        className="text-slate-400 hover:text-white cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Glass Input Pill matching bg_glass_pill.xml */}
              <div
                className="flex items-end gap-2 px-2.5 py-2 rounded-[28px] border border-[#AAD7FF]/35 backdrop-blur-md"
                style={{
                  background:
                    'linear-gradient(135deg, rgba(255,255,255,0.12) 0%, rgba(65,145,255,0.15) 100%)',
                }}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept="image/*,application/pdf,text/*,.md,.json,.ts,.tsx,.js,.jsx,.html,.css,.java,.kt,.py"
                  className="hidden"
                  onChange={(e) => {
                    void handleAttachFiles(e.target.files);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-10 h-10 rounded-full hover:bg-white/10 flex items-center justify-center text-white/85 shrink-0 cursor-pointer"
                  title="Attach images, PDFs, or code files"
                >
                  <Paperclip className="w-5 h-5" />
                </button>

                <textarea
                  rows={1}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      void sendMessage();
                    }
                  }}
                  placeholder="Ask Liya Baby anything..."
                  className="flex-1 max-h-36 bg-transparent py-2 px-1 text-[15px] text-white placeholder:text-[#EBF4FF]/60 resize-none focus:outline-none"
                />

                {isStreaming ? (
                  <button
                    type="button"
                    onClick={stopStreaming}
                    className="w-10 h-10 rounded-full bg-rose-500/80 hover:bg-rose-500 flex items-center justify-center text-white shrink-0 cursor-pointer"
                    title="Stop generation"
                  >
                    <Square className="w-4 h-4 fill-current" />
                  </button>
                ) : prompt.trim().length > 0 || attachments.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => void sendMessage()}
                    className="w-10 h-10 rounded-full bg-gradient-to-r from-[#00D9F5] to-[#00F5A0] text-slate-950 flex items-center justify-center shrink-0 hover:opacity-95 cursor-pointer"
                    title="Send message"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => toggleDictation(true)}
                    className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 cursor-pointer ${
                      isListening
                        ? 'bg-emerald-400 text-slate-950 animate-pulse'
                        : 'hover:bg-white/10 text-cyan-300'
                    }`}
                    title="Voice input"
                  >
                    <AudioWaveform className="w-5 h-5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      {activeModal === 'prompts' && (
        <QuickPromptsModal
          onSelect={(text) => setPrompt(text)}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'memory' && (
        <MemoryVaultModal
          notes={memories}
          onAddNote={(note) => setMemories((prev) => [note, ...prev])}
          onDeleteNote={(idx) => setMemories((prev) => prev.filter((_, i) => i !== idx))}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'model' && (
        <ModelVoiceModal
          activeModel={activeModel}
          activeVoice={activeVoice}
          onSelectModel={(m) => setActiveModel(m)}
          onSelectVoice={(v) => setActiveVoice(v)}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'settings' && (
        <SettingsProfileModal
          userName={userName}
          activeModel={activeModel}
          activeVoice={activeVoice}
          onUpdateUserName={(name) => setUserName(name)}
          onClearChats={() => {
            setSessions([]);
            setActiveSessionId(null);
            showToast('Cleared saved conversations.');
          }}
          onClose={() => setActiveModal(null)}
        />
      )}
    </div>
  );
}

export default App;
