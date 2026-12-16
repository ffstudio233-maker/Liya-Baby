import React, { useState } from 'react';
import {
  Brain,
  Check,
  Plus,
  Sliders,
  Sparkles,
  Trash2,
  User,
  Volume2,
  X,
} from 'lucide-react';
import type { ChatModelId } from '../types';

export const QUICK_PROMPT_PRESETS: Array<{ title: string; subtitle: string; prompt: string }> = [
  {
    title: 'Android App বানাতে চাই',
    subtitle: 'নতুন অ্যাপের আইডিয়া ও আর্কিটেকচার',
    prompt: 'আমি একটি নতুন Android অ্যাপ বানাতে চাই, আমাকে ধাপে ধাপে বিস্তারিত পরিকল্পনা দাও।',
  },
  {
    title: 'Java / TypeScript কোড ঠিক করো',
    subtitle: 'ক্লিন কোড ও বাগ ফিক্স',
    prompt: 'নিচের কোডের সমস্যা খুঁজে ঠিক করে দাও এবং কীভাবে কাজ করে বুঝিয়ে বলো:\n',
  },
  {
    title: 'বাংলা ↔ ইংরেজি অনুবাদ',
    subtitle: 'সহজ ও প্রফেশনাল অনুবাদ',
    prompt: 'নিচের লেখাটি সুন্দর ও স্বাভাবিক ইংরেজিতে অনুবাদ করো:\n',
  },
  {
    title: 'Summarize & Action Plan',
    subtitle: 'Turn messy notes into clear steps',
    prompt: 'Summarize the key points and give me an actionable step-by-step checklist for:\n',
  },
];

export const AVAILABLE_CHAT_MODELS: Array<{ id: ChatModelId; label: string; badge: string }> = [
  { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen', badge: 'Balanced & Fast' },
  { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash Lite', badge: 'Ultra Low Latency' },
];

export const LIVE_VOICES = ['Aoede', 'Kore', 'Puck', 'Zephyr', 'Umbriel', 'Gacrux'];

interface CosmicModalShellProps {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
}

const CosmicModalShell: React.FC<CosmicModalShellProps> = ({
  title,
  subtitle,
  icon,
  onClose,
  children,
}) => (
  <div
    className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4"
    onClick={onClose}
  >
    <div
      className="w-full max-w-md rounded-3xl border border-sky-400/25 bg-gradient-to-b from-[#0C192E] to-[#060D1A] shadow-2xl shadow-blue-950/60 overflow-hidden"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-3 border-b border-white/10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-cyan-500/15 border border-cyan-400/30 flex items-center justify-center text-cyan-300">
            {icon}
          </div>
          <div>
            <h3 className="text-base font-bold text-white">{title}</h3>
            <p className="text-xs text-slate-400">{subtitle}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-2 rounded-full text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="p-5 max-h-[70vh] overflow-y-auto space-y-3">{children}</div>
    </div>
  </div>
);

export const QuickPromptsModal: React.FC<{
  onSelect: (prompt: string) => void;
  onClose: () => void;
}> = ({ onSelect, onClose }) => (
  <CosmicModalShell
    title="Quick Prompts"
    subtitle="এক ট্যাপে প্রম্পট ইনপুটে বসান"
    icon={<Sparkles className="w-5 h-5" />}
    onClose={onClose}
  >
    {QUICK_PROMPT_PRESETS.map((p) => (
      <button
        key={p.title}
        type="button"
        onClick={() => {
          onSelect(p.prompt);
          onClose();
        }}
        className="w-full text-left p-3.5 rounded-2xl bg-[#11223B]/80 hover:bg-[#162C4B] border border-sky-300/15 transition-colors cursor-pointer"
      >
        <div className="text-sm font-semibold text-white">{p.title}</div>
        <div className="text-xs text-slate-400 mt-0.5">{p.subtitle}</div>
      </button>
    ))}
  </CosmicModalShell>
);

export const MemoryVaultModal: React.FC<{
  notes: string[];
  onAddNote: (note: string) => void;
  onDeleteNote: (index: number) => void;
  onClose: () => void;
}> = ({ notes, onAddNote, onDeleteNote, onClose }) => {
  const [draft, setDraft] = useState('');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    onAddNote(draft.trim());
    setDraft('');
  };

  return (
    <CosmicModalShell
      title="Memory Vault"
      subtitle="Liya Baby যেন মনে রাখে এমন তথ্য সংরক্ষণ করুন"
      icon={<Brain className="w-5 h-5" />}
      onClose={onClose}
    >
      <form onSubmit={submit} className="flex gap-2">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Write fact or preference to remember..."
          className="flex-1 rounded-xl bg-black/50 border border-white/15 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400/60"
        />
        <button
          type="submit"
          className="px-3.5 py-2.5 rounded-xl bg-cyan-400 text-slate-950 font-semibold text-sm hover:bg-cyan-300 transition-colors inline-flex items-center gap-1 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Save
        </button>
      </form>

      {notes.length === 0 ? (
        <div className="text-center py-6 text-xs text-slate-400">
          No saved memories yet. Add preferences, your name, language, or project notes.
        </div>
      ) : (
        <div className="space-y-2 pt-1">
          {notes.map((note, idx) => (
            <div
              key={`${idx}-${note.slice(0, 12)}`}
              className="flex items-start justify-between gap-2 p-3 rounded-xl bg-white/5 border border-white/10"
            >
              <span className="text-sm text-slate-100 leading-snug">{note}</span>
              <button
                type="button"
                onClick={() => onDeleteNote(idx)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                aria-label="Delete memory"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </CosmicModalShell>
  );
};

export const ModelVoiceModal: React.FC<{
  activeModel: ChatModelId;
  activeVoice: string;
  onSelectModel: (model: ChatModelId) => void;
  onSelectVoice: (voice: string) => void;
  onClose: () => void;
}> = ({ activeModel, activeVoice, onSelectModel, onSelectVoice, onClose }) => (
  <CosmicModalShell
    title="Customize Model & Voice"
    subtitle="চ্যাট মডেল এবং ভয়েস পার্সোনা নির্বাচন করুন"
    icon={<Sliders className="w-5 h-5" />}
    onClose={onClose}
  >
    <div className="space-y-2">
      <div className="text-xs font-semibold uppercase tracking-wider text-cyan-300/80">
        Chat Model
      </div>
      {AVAILABLE_CHAT_MODELS.map((m) => {
        const selected = m.id === activeModel;
        return (
          <button
            key={m.id}
            type="button"
            onClick={() => onSelectModel(m.id)}
            className={`w-full flex items-center justify-between p-3 rounded-2xl border transition-colors cursor-pointer ${
              selected
                ? 'bg-emerald-500/15 border-emerald-400/50 text-white'
                : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
            }`}
          >
            <div className="text-left">
              <div className="text-sm font-semibold">{m.label}</div>
              <div className="text-xs text-slate-400">{m.badge}</div>
            </div>
            {selected && <Check className="w-4 h-4 text-emerald-400" />}
          </button>
        );
      })}
    </div>

    <div className="space-y-2 pt-2">
      <div className="text-xs font-semibold uppercase tracking-wider text-cyan-300/80">
        Voice Persona
      </div>
      <div className="grid grid-cols-2 gap-2">
        {LIVE_VOICES.map((voice) => {
          const selected = voice === activeVoice;
          return (
            <button
              key={voice}
              type="button"
              onClick={() => onSelectVoice(voice)}
              className={`flex items-center justify-between px-3 py-2.5 rounded-xl border text-sm transition-colors cursor-pointer ${
                selected
                  ? 'bg-cyan-500/20 border-cyan-400/50 text-white font-semibold'
                  : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <Volume2 className="w-3.5 h-3.5 text-cyan-300" />
                {voice}
              </span>
              {selected && <Check className="w-3.5 h-3.5 text-cyan-300" />}
            </button>
          );
        })}
      </div>
    </div>
  </CosmicModalShell>
);

export const SettingsProfileModal: React.FC<{
  userName: string;
  activeModel: ChatModelId;
  activeVoice: string;
  onUpdateUserName: (name: string) => void;
  onClearChats: () => void;
  onClose: () => void;
}> = ({ userName, activeModel, activeVoice, onUpdateUserName, onClearChats, onClose }) => {
  const [nameInput, setNameInput] = useState(userName);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateUserName(nameInput.trim() || 'Friend');
    onClose();
  };

  return (
    <CosmicModalShell
      title="Profile & Settings"
      subtitle="Liya Baby প্রোফাইল ও কাস্টম সেটিংস"
      icon={<User className="w-5 h-5" />}
      onClose={onClose}
    >
      <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 text-xs text-slate-300 space-y-1">
        <div>
          Active Model: <span className="text-cyan-300 font-semibold">{activeModel}</span>
        </div>
        <div>
          Voice Persona: <span className="text-emerald-300 font-semibold">{activeVoice}</span>
        </div>
      </div>

      <form onSubmit={handleSave} className="space-y-2">
        <label className="block text-xs font-medium text-slate-300">Display Name</label>
        <div className="flex gap-2">
          <input
            type="text"
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            placeholder="Your name..."
            className="flex-1 rounded-xl bg-black/50 border border-white/15 px-3.5 py-2 text-sm text-white focus:outline-none focus:border-cyan-400/60"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-cyan-400 text-slate-950 font-semibold text-sm hover:bg-cyan-300 transition-colors cursor-pointer"
          >
            Save
          </button>
        </div>
      </form>

      <button
        type="button"
        onClick={() => {
          onClearChats();
          onClose();
        }}
        className="w-full flex items-center justify-center gap-2 p-3 rounded-2xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-300 text-sm font-medium transition-colors cursor-pointer"
      >
        <Trash2 className="w-4 h-4" />
        Clear Saved Conversations
      </button>
    </CosmicModalShell>
  );
};
