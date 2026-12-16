import React, { useEffect, useRef, useState } from 'react';
import {
  Code2,
  Eye,
  Lock,
  Pause,
  Play,
  RotateCw,
  Save,
  Sparkles,
  Star,
  Volume2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { NexFileItem } from '../types';
import { formatBytes } from '../data/nexfileSeed';

export const SafeFolderPinModal: React.FC<{
  savedPin: string;
  onUnlock: () => void;
  onClose: () => void;
}> = ({ savedPin, onUnlock, onClose }) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  const handleDigit = (d: string) => {
    if (pin.length >= 4) return;
    const next = pin + d;
    setPin(next);
    setError('');
    if (next.length === 4) {
      if (next === savedPin) {
        onUnlock();
      } else {
        setError('Incorrect PIN (default is 1234)');
        setTimeout(() => setPin(''), 350);
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xs rounded-3xl border border-emerald-400/30 bg-gradient-to-b from-[#0C1928] to-[#060B12] p-6 text-center shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-400/40 flex items-center justify-center mx-auto text-[#00F5D4]">
          <Lock className="w-6 h-6" />
        </div>
        <h3 className="text-lg font-bold text-white mt-3">Safe Folder Lock</h3>
        <p className="text-xs text-slate-400 mt-1">Enter 4-digit PIN (default: 1234)</p>

        <div className="flex justify-center gap-3 my-5">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className={`w-3.5 h-3.5 rounded-full border transition-all ${
                i < pin.length
                  ? 'bg-[#00F5D4] border-[#00F5D4] scale-110 shadow-[0_0_10px_#00F5D4]'
                  : 'border-slate-600 bg-transparent'
              }`}
            />
          ))}
        </div>

        {error && <p className="text-xs text-rose-400 mb-3">{error}</p>}

        <div className="grid grid-cols-3 gap-2.5">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '←'].map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                if (key === 'C') setPin('');
                else if (key === '←') setPin((p) => p.slice(0, -1));
                else handleDigit(key);
              }}
              className="h-12 rounded-2xl bg-white/5 hover:bg-white/15 border border-white/10 text-base font-semibold text-white transition-colors cursor-pointer"
            >
              {key}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export const AudioPlayerModal: React.FC<{
  file: NexFileItem;
  onClose: () => void;
}> = ({ file, onClose }) => {
  const [playing, setPlaying] = useState(false);
  const [visualMode, setVisualMode] = useState<'aurora' | 'cyber'>('aurora');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const oscStopRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let phase = 0;
    const dataArray = new Uint8Array(64);

    const render = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#07111E');
      bg.addColorStop(1, '#040910');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      if (analyserRef.current && playing) {
        analyserRef.current.getByteFrequencyData(dataArray);
      } else {
        for (let i = 0; i < dataArray.length; i++) {
          dataArray[i] = playing
            ? Math.round(90 + 80 * Math.sin(phase * 2 + i * 0.35))
            : Math.round(24 + 14 * Math.sin(phase + i * 0.25));
        }
      }
      phase += playing ? 0.055 : 0.018;

      const barCount = 36;
      const barWidth = (w - 40) / barCount;

      if (visualMode === 'cyber') {
        for (let i = 0; i < barCount; i++) {
          const v = dataArray[i % dataArray.length] / 255;
          const barH = Math.max(8, v * (h * 0.72));
          const x = 20 + i * barWidth;
          const y = h - barH - 18;
          const grad = ctx.createLinearGradient(x, y, x, h - 18);
          grad.addColorStop(0, '#39FF14');
          grad.addColorStop(0.5, '#00F5D4');
          grad.addColorStop(1, 'rgba(0, 245, 212, 0.15)');
          ctx.fillStyle = grad;
          ctx.fillRect(x + 2, y, Math.max(3, barWidth - 5), barH);
        }
      } else {
        // Aurora Glass Wave Ribbon
        for (let layer = 0; layer < 3; layer++) {
          ctx.beginPath();
          const baseY = h * (0.45 + layer * 0.12);
          ctx.moveTo(0, baseY);
          for (let i = 0; i <= barCount; i++) {
            const v = dataArray[(i + layer * 5) % dataArray.length] / 255;
            const x = (i / barCount) * w;
            const y = baseY - Math.sin(phase + i * 0.4 + layer) * (18 + v * 58);
            ctx.lineTo(x, y);
          }
          ctx.strokeStyle =
            layer === 0
              ? 'rgba(0, 245, 212, 0.85)'
              : layer === 1
                ? 'rgba(57, 255, 20, 0.6)'
                : 'rgba(124, 196, 255, 0.5)';
          ctx.lineWidth = 3 - layer * 0.5;
          ctx.stroke();
        }
      }

      raf = requestAnimationFrame(render);
    };

    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [playing, visualMode]);

  useEffect(() => {
    return () => {
      oscStopRef.current?.();
      audioCtxRef.current?.close().catch(() => undefined);
    };
  }, []);

  const togglePlay = async () => {
    if (file.isSynthSample || !file.dataUrl) {
      if (playing) {
        oscStopRef.current?.();
        oscStopRef.current = null;
        setPlaying(false);
        return;
      }
      const ctx = audioCtxRef.current ?? new AudioContext();
      audioCtxRef.current = ctx;
      if (ctx.state === 'suspended') await ctx.resume();

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      analyserRef.current = analyser;

      const gain = ctx.createGain();
      gain.gain.value = 0.08;
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.type = 'sine';
      osc2.type = 'triangle';
      osc1.frequency.value = 220;
      osc2.frequency.value = 329.63;

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(analyser);
      analyser.connect(ctx.destination);
      osc1.start();
      osc2.start();

      const timer = window.setInterval(() => {
        const notes = [220, 261.63, 293.66, 329.63, 392.0];
        const next = notes[Math.floor(Math.random() * notes.length)];
        osc1.frequency.setTargetAtTime(next, ctx.currentTime, 0.25);
        osc2.frequency.setTargetAtTime(next * 1.5, ctx.currentTime, 0.25);
      }, 900);

      oscStopRef.current = () => {
        clearInterval(timer);
        try {
          osc1.stop();
          osc2.stop();
        } catch {
          // already stopped
        }
      };
      setPlaying(true);
      return;
    }

    const audioEl = audioRef.current;
    if (!audioEl) return;
    if (playing) {
      audioEl.pause();
      setPlaying(false);
    } else {
      if (!analyserRef.current) {
        try {
          const ctx = new AudioContext();
          audioCtxRef.current = ctx;
          const src = ctx.createMediaElementSource(audioEl);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 128;
          src.connect(analyser);
          analyser.connect(ctx.destination);
          analyserRef.current = analyser;
        } catch {
          // fallback if MediaElementSource fails
        }
      }
      await audioEl.play();
      setPlaying(true);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-3xl border border-[#00F5D4]/30 bg-[#07111C] overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div className="flex items-center gap-2.5 min-w-0">
            <Volume2 className="w-5 h-5 text-[#00F5D4] shrink-0" />
            <div className="truncate">
              <div className="text-sm font-bold text-white truncate">{file.name}</div>
              <div className="text-xs text-slate-400">{formatBytes(file.size)}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <canvas
            ref={canvasRef}
            width={420}
            height={170}
            className="w-full h-44 rounded-2xl border border-[#00F5D4]/25"
          />

          {file.dataUrl && !file.isSynthSample && (
            <audio
              ref={audioRef}
              src={file.dataUrl}
              onEnded={() => setPlaying(false)}
              className="hidden"
            />
          )}

          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setVisualMode((m) => (m === 'aurora' ? 'cyber' : 'aurora'))}
              className="px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs font-medium text-[#00F5D4] hover:bg-white/10 cursor-pointer"
            >
              Visualizer: {visualMode === 'aurora' ? 'Aurora Wave' : 'Cyber Bars'}
            </button>

            <button
              type="button"
              onClick={togglePlay}
              className="px-5 py-2.5 rounded-full bg-gradient-to-r from-[#00F5D4] to-[#39FF14] text-slate-950 font-bold text-sm inline-flex items-center gap-2 cursor-pointer shadow-lg shadow-emerald-500/20"
            >
              {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {playing ? 'Pause' : 'Play'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const ImageViewerModal: React.FC<{
  file: NexFileItem;
  onToggleStar: () => void;
  onAskLiya: () => void;
  onClose: () => void;
}> = ({ file, onToggleStar, onAskLiya, onClose }) => {
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-black/95 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="flex items-center justify-between px-5 py-4 border-b border-white/10"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="min-w-0">
          <div className="text-sm font-bold text-white truncate">{file.name}</div>
          <div className="text-xs text-slate-400">{formatBytes(file.size)}</div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer"
            title="Zoom Out"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(3, z + 0.25))}
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer"
            title="Zoom In"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setRotation((r) => (r + 90) % 360)}
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer"
            title="Rotate"
          >
            <RotateCw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onToggleStar}
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 cursor-pointer"
            title="Star"
          >
            <Star
              className={`w-4 h-4 ${file.starred ? 'text-amber-400 fill-amber-400' : 'text-white'}`}
            />
          </button>
          <button
            type="button"
            onClick={onAskLiya}
            className="px-3 py-1.5 rounded-full bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-cyan-500/30 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Ask Liya
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div
        className="flex-1 flex items-center justify-center overflow-auto p-6"
        onClick={(e) => e.stopPropagation()}
      >
        {file.dataUrl ? (
          <img
            src={file.dataUrl}
            alt={file.name}
            style={{ transform: `scale(${zoom}) rotate(${rotation}deg)` }}
            className="max-h-full max-w-full object-contain rounded-xl transition-transform duration-200"
          />
        ) : (
          <div className="text-slate-400 text-sm">No image preview available.</div>
        )}
      </div>
    </div>
  );
};

export const VideoPlayerModal: React.FC<{
  file: NexFileItem;
  onClose: () => void;
}> = ({ file, onClose }) => (
  <div
    className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-md p-4"
    onClick={onClose}
  >
    <div
      className="w-full max-w-3xl rounded-3xl border border-[#00F5D4]/30 bg-[#07111C] overflow-hidden shadow-2xl"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
        <span className="text-sm font-bold text-white truncate">{file.name}</span>
        <button
          type="button"
          onClick={onClose}
          className="p-2 rounded-full text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="p-4 bg-black">
        {file.dataUrl ? (
          <video src={file.dataUrl} controls autoPlay className="w-full max-h-[70vh] rounded-xl" />
        ) : (
          <div className="py-16 text-center text-sm text-slate-400">
            Video preview unavailable.
          </div>
        )}
      </div>
    </div>
  </div>
);

export const CodeHtmlEditorModal: React.FC<{
  file: NexFileItem;
  onSave: (newText: string) => void;
  onAskLiya: (text: string) => void;
  onClose: () => void;
}> = ({ file, onSave, onAskLiya, onClose }) => {
  const [content, setContent] = useState(file.textContent ?? '');
  const isHtml = file.name.toLowerCase().endsWith('.html') || file.mimeType === 'text/html';
  const [previewHtml, setPreviewHtml] = useState(isHtml);
  const [savedNotice, setSavedNotice] = useState(false);

  const handleSave = () => {
    onSave(content);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1500);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl h-[82vh] flex flex-col rounded-3xl border border-[#00F5D4]/30 bg-[#07111C] overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-b border-white/10">
          <div className="flex items-center gap-2.5 min-w-0">
            <Code2 className="w-5 h-5 text-[#00F5D4] shrink-0" />
            <span className="text-sm font-bold text-white truncate">{file.name}</span>
          </div>
          <div className="flex items-center gap-2">
            {isHtml && (
              <button
                type="button"
                onClick={() => setPreviewHtml((p) => !p)}
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-[#39FF14] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                {previewHtml ? 'Edit Code' : 'Live Preview'}
              </button>
            )}
            <button
              type="button"
              onClick={() => onAskLiya(content)}
              className="px-3 py-1.5 rounded-xl bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-cyan-500/30 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Ask Liya
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-3 py-1.5 rounded-xl bg-[#00F5D4] text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 hover:bg-teal-300 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              {savedNotice ? 'Saved!' : 'Save'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-full text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-hidden">
          {previewHtml ? (
            <iframe
              title={file.name}
              sandbox="allow-scripts"
              srcDoc={content}
              className="w-full h-full bg-white border-0"
            />
          ) : (
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              spellCheck={false}
              className="w-full h-full p-4 bg-[#040910] text-slate-100 font-mono text-xs sm:text-sm leading-relaxed resize-none focus:outline-none"
            />
          )}
        </div>
      </div>
    </div>
  );
};
