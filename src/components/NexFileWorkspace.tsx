import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Code2,
  Download,
  FileText,
  Film,
  FolderLock,
  HardDrive,
  Image as ImageIcon,
  Music,
  Plus,
  Search,
  Sparkles,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import type { ChatAttachment, NexFileCategory, NexFileItem } from '../types';
import { classifyFileCategory, formatBytes } from '../data/nexfileSeed';
import {
  AudioPlayerModal,
  CodeHtmlEditorModal,
  ImageViewerModal,
  SafeFolderPinModal,
  VideoPlayerModal,
} from './NexFileViewers';

interface NexFileWorkspaceProps {
  files: NexFileItem[];
  onAddFiles: (items: NexFileItem[]) => void;
  onUpdateFile: (id: string, patch: Partial<NexFileItem>) => void;
  onDeleteFile: (id: string) => void;
  onSendToLiya: (attachment: ChatAttachment) => void;
}

type ActiveFilter =
  | { type: 'home' }
  | { type: 'category'; category: NexFileCategory; label: string }
  | { type: 'all'; label: string }
  | { type: 'starred'; label: string }
  | { type: 'safe'; label: string };

export const NexFileWorkspace: React.FC<NexFileWorkspaceProps> = ({
  files,
  onAddFiles,
  onUpdateFile,
  onDeleteFile,
  onSendToLiya,
}) => {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<ActiveFilter>({ type: 'home' });
  const [safeUnlocked, setSafeUnlocked] = useState(false);
  const [showPinModal, setShowPinModal] = useState(false);
  const [activeFile, setActiveFile] = useState<NexFileItem | null>(null);
  const [newNoteOpen, setNewNoteOpen] = useState(false);
  const [newNoteName, setNewNoteName] = useState('snippet.html');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const visibleMainFiles = useMemo(() => files.filter((f) => !f.inSafeFolder), [files]);
  const safeFiles = useMemo(() => files.filter((f) => f.inSafeFolder), [files]);

  const categoryStats = useMemo(() => {
    const map: Record<NexFileCategory, { count: number; bytes: number }> = {
      downloads: { count: 0, bytes: 0 },
      images: { count: 0, bytes: 0 },
      videos: { count: 0, bytes: 0 },
      audio: { count: 0, bytes: 0 },
      documents: { count: 0, bytes: 0 },
      code: { count: 0, bytes: 0 },
    };
    for (const f of visibleMainFiles) {
      map[f.category].count += 1;
      map[f.category].bytes += f.size;
    }
    return map;
  }, [visibleMainFiles]);

  const totalBytes = useMemo(
    () => visibleMainFiles.reduce((acc, f) => acc + f.size, 0),
    [visibleMainFiles]
  );

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase();
    let base: NexFileItem[] = [];
    if (filter.type === 'safe') {
      base = safeFiles;
    } else if (filter.type === 'starred') {
      base = visibleMainFiles.filter((f) => f.starred);
    } else if (filter.type === 'category') {
      base = visibleMainFiles.filter((f) => f.category === filter.category);
    } else {
      base = visibleMainFiles;
    }
    if (!q) return base;
    return base.filter(
      (f) => f.name.toLowerCase().includes(q) || f.folder.toLowerCase().includes(q)
    );
  }, [filter, safeFiles, search, visibleMainFiles]);

  const handleUploadFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const added: NexFileItem[] = [];
    for (const raw of Array.from(fileList)) {
      const category = classifyFileCategory(raw.name, raw.type);
      const isText = category === 'code';
      const item: NexFileItem = {
        id: `nf-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        name: raw.name,
        category,
        mimeType: raw.type || 'application/octet-stream',
        size: raw.size,
        updatedAt: Date.now(),
        folder: filter.type === 'safe' ? 'Safe Folder' : `Internal Storage/${category}`,
        starred: false,
        inSafeFolder: filter.type === 'safe',
      };

      if (isText && raw.size < 2_000_000) {
        item.textContent = await raw.text();
      } else if (raw.size < 12_000_000) {
        item.dataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result ?? ''));
          reader.readAsDataURL(raw);
        });
      }
      added.push(item);
    }
    onAddFiles(added);
  };

  const createNewCodeFile = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newNoteName.trim() || 'untitled.txt';
    const item: NexFileItem = {
      id: `nf-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name: cleanName,
      category: 'code',
      mimeType: cleanName.endsWith('.html') ? 'text/html' : 'text/plain',
      size: 64,
      updatedAt: Date.now(),
      folder: 'Internal Storage/Code',
      starred: false,
      inSafeFolder: false,
      textContent: cleanName.endsWith('.html')
        ? '<!DOCTYPE html>\n<html>\n  <body style="background:#070c14;color:#00f5d4;font-family:sans-serif;padding:2rem;">\n    <h2>Hello from NexFile</h2>\n  </body>\n</html>'
        : '// New NexFile workspace note\n',
    };
    onAddFiles([item]);
    setNewNoteOpen(false);
    setActiveFile(item);
  };

  const askLiyaAboutFile = (file: NexFileItem, overrideText?: string) => {
    let dataBase64: string | undefined;
    if (file.dataUrl && file.dataUrl.includes(',')) {
      dataBase64 = file.dataUrl.split(',')[1];
    }
    onSendToLiya({
      id: `att-${file.id}`,
      name: file.name,
      mimeType: file.mimeType,
      size: file.size,
      dataBase64,
      textContent: overrideText ?? file.textContent,
      previewUrl: file.category === 'images' ? file.dataUrl : undefined,
    });
  };

  const renderIconForCategory = (cat: NexFileCategory) => {
    switch (cat) {
      case 'images':
        return <ImageIcon className="w-5 h-5 text-[#00F5D4]" />;
      case 'videos':
        return <Film className="w-5 h-5 text-[#00F5D4]" />;
      case 'audio':
        return <Music className="w-5 h-5 text-[#39FF14]" />;
      case 'code':
        return <Code2 className="w-5 h-5 text-[#39FF14]" />;
      case 'documents':
        return <FileText className="w-5 h-5 text-sky-400" />;
      default:
        return <Download className="w-5 h-5 text-[#00F5D4]" />;
    }
  };

  return (
    <div className="flex-1 overflow-y-auto bg-[#070C14] px-4 sm:px-6 py-5">
      <input
        ref={fileInputRef}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => {
          void handleUploadFiles(e.target.files);
          e.target.value = '';
        }}
      />

      <div className="max-w-4xl mx-auto space-y-6 pb-8">
        {/* Search & Action Header */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1 flex items-center gap-3 h-12 px-4 rounded-full bg-[#0E1D2B]/70 border border-[#00F5D4]/40 focus-within:border-[#39FF14]/70 transition-colors">
            <Search className="w-4 h-4 text-[#00F5D4] shrink-0" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search files, audio, video, code..."
              className="flex-1 bg-transparent text-sm text-[#F4FAFF] placeholder:text-[#8FA6B8] focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="h-12 px-4 rounded-full bg-gradient-to-r from-[#00F5D4] to-[#39FF14] text-slate-950 font-bold text-xs sm:text-sm inline-flex items-center gap-2 hover:opacity-95 transition-opacity cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              Upload Files
            </button>
            <button
              type="button"
              onClick={() => setNewNoteOpen((v) => !v)}
              className="h-12 px-4 rounded-full bg-[#0E1D2B]/90 border border-[#00F5D4]/40 text-[#00F5D4] font-semibold text-xs sm:text-sm inline-flex items-center gap-1.5 hover:bg-[#13293E] transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              New Code/HTML
            </button>
          </div>
        </div>

        {newNoteOpen && (
          <form
            onSubmit={createNewCodeFile}
            className="flex items-center gap-2 p-3 rounded-2xl bg-[#0E1D2B]/80 border border-[#00F5D4]/30"
          >
            <input
              type="text"
              value={newNoteName}
              onChange={(e) => setNewNoteName(e.target.value)}
              placeholder="filename.html or notes.txt"
              className="flex-1 bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-[#00F5D4]"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[#00F5D4] text-slate-950 font-bold text-xs cursor-pointer"
            >
              Create
            </button>
          </form>
        )}

        {filter.type === 'home' && !search.trim() ? (
          <>
            {/* Recents */}
            <section>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-base font-bold text-[#F4FAFF]">Recents</h2>
                <button
                  type="button"
                  onClick={() => setFilter({ type: 'all', label: 'All Storage' })}
                  className="text-xs font-bold text-[#00F5D4] hover:underline cursor-pointer"
                >
                  See all
                </button>
              </div>
              <div className="flex gap-3 overflow-x-auto pb-2">
                {visibleMainFiles.slice(0, 6).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setActiveFile(f)}
                    className="min-w-[170px] max-w-[190px] text-left p-3.5 rounded-2xl bg-[#0E1D2B]/65 border border-[#00F5D4]/30 hover:border-[#39FF14]/60 transition-colors shrink-0 cursor-pointer"
                  >
                    <div className="flex items-center justify-between mb-2">
                      {renderIconForCategory(f.category)}
                      {f.starred && <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />}
                    </div>
                    <div className="text-sm font-semibold text-white truncate">{f.name}</div>
                    <div className="text-[11px] text-[#9BB0C1] mt-0.5">{formatBytes(f.size)}</div>
                  </button>
                ))}
              </div>
            </section>

            {/* Categories Grid matching NexFile main.xml */}
            <section>
              <h2 className="text-base font-bold text-[#F4FAFF] mb-3">Categories</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {[
                  {
                    id: 'downloads' as const,
                    label: 'Downloads',
                    icon: <Download className="w-6 h-6 text-[#00F5D4]" />,
                    border: 'border-[#00F5D4]/45',
                    stat: `${categoryStats.downloads.count} files • ${formatBytes(categoryStats.downloads.bytes)}`,
                  },
                  {
                    id: 'images' as const,
                    label: 'Images',
                    icon: <ImageIcon className="w-6 h-6 text-[#00F5D4]" />,
                    border: 'border-[#00F5D4]/45',
                    stat: `${categoryStats.images.count} files • ${formatBytes(categoryStats.images.bytes)}`,
                  },
                  {
                    id: 'videos' as const,
                    label: 'Videos',
                    icon: <Film className="w-6 h-6 text-[#00F5D4]" />,
                    border: 'border-[#00F5D4]/45',
                    stat: `${categoryStats.videos.count} files • ${formatBytes(categoryStats.videos.bytes)}`,
                  },
                  {
                    id: 'audio' as const,
                    label: 'Audio',
                    icon: <Music className="w-6 h-6 text-[#39FF14]" />,
                    border: 'border-[#39FF14]/45',
                    stat: `${categoryStats.audio.count} tracks • ${formatBytes(categoryStats.audio.bytes)}`,
                  },
                  {
                    id: 'code' as const,
                    label: 'Code & Docs',
                    icon: <Code2 className="w-6 h-6 text-[#39FF14]" />,
                    border: 'border-[#39FF14]/45',
                    stat: `${categoryStats.code.count + categoryStats.documents.count} files`,
                  },
                ].map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setFilter({ type: 'category', category: c.id, label: c.label })}
                    className={`flex items-center gap-3.5 h-20 px-4 rounded-2xl bg-[#0E1D2B]/65 border ${c.border} hover:bg-[#13283B] transition-colors text-left cursor-pointer`}
                  >
                    {c.icon}
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[#F4FAFF] truncate">{c.label}</div>
                      <div className="text-xs text-[#9BB0C1] truncate">{c.stat}</div>
                    </div>
                  </button>
                ))}

                <button
                  type="button"
                  onClick={() => setFilter({ type: 'all', label: 'Internal Storage' })}
                  className="flex items-center gap-3.5 h-20 px-4 rounded-2xl bg-[#0E1D2B]/65 border border-[#00F5D4]/45 hover:bg-[#13283B] transition-colors text-left cursor-pointer"
                >
                  <HardDrive className="w-6 h-6 text-[#00F5D4]" />
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[#F4FAFF] truncate">Internal Storage</div>
                    <div className="text-xs text-[#9BB0C1] truncate">{formatBytes(totalBytes)}</div>
                  </div>
                </button>
              </div>
            </section>

            {/* Collections */}
            <section>
              <h2 className="text-base font-bold text-[#F4FAFF] mb-3">Collections</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setFilter({ type: 'starred', label: 'Starred' })}
                  className="flex items-center gap-3.5 h-20 px-4 rounded-2xl bg-[#0E1D2B]/65 border border-amber-400/35 hover:bg-[#13283B] transition-colors text-left cursor-pointer"
                >
                  <Star className="w-6 h-6 text-amber-400" />
                  <div>
                    <div className="text-sm font-bold text-[#F4FAFF]">Starred</div>
                    <div className="text-xs text-[#9BB0C1]">
                      {visibleMainFiles.filter((f) => f.starred).length} favorites
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (safeUnlocked) {
                      setFilter({ type: 'safe', label: 'Safe Folder' });
                    } else {
                      setShowPinModal(true);
                    }
                  }}
                  className="flex items-center gap-3.5 h-20 px-4 rounded-2xl bg-[#0E1D2B]/65 border border-emerald-400/40 hover:bg-[#13283B] transition-colors text-left cursor-pointer"
                >
                  <FolderLock className="w-6 h-6 text-[#39FF14]" />
                  <div>
                    <div className="text-sm font-bold text-[#F4FAFF]">Safe Folder</div>
                    <div className="text-xs text-[#9BB0C1]">
                      {safeUnlocked ? `${safeFiles.length} protected files` : 'PIN Locked (1234)'}
                    </div>
                  </div>
                </button>
              </div>
            </section>
          </>
        ) : (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                {filter.type !== 'home' && (
                  <button
                    type="button"
                    onClick={() => setFilter({ type: 'home' })}
                    className="p-2 rounded-full bg-white/5 hover:bg-white/10 text-[#00F5D4] cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                )}
                <h2 className="text-base font-bold text-[#F4FAFF]">
                  {search.trim() ? `Search: "${search}"` : filter.type !== 'home' ? filter.label : 'Files'}
                </h2>
              </div>
              <span className="text-xs text-[#9BB0C1]">{filteredList.length} item(s)</span>
            </div>

            {filteredList.length === 0 ? (
              <div className="p-10 rounded-3xl border border-dashed border-[#00F5D4]/30 text-center text-sm text-[#9BB0C1]">
                No files here yet. Upload local files or create a new code/HTML note above.
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredList.map((f) => (
                  <div
                    key={f.id}
                    className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#0E1D2B]/70 border border-[#00F5D4]/25 hover:border-[#00F5D4]/55 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => setActiveFile(f)}
                      className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <div className="w-10 h-10 rounded-xl bg-black/40 border border-white/10 flex items-center justify-center shrink-0">
                        {renderIconForCategory(f.category)}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-white truncate">{f.name}</div>
                        <div className="text-xs text-[#9BB0C1] truncate">
                          {f.folder} • {formatBytes(f.size)}
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {(f.category === 'images' || f.category === 'code') && (
                        <button
                          type="button"
                          onClick={() => askLiyaAboutFile(f)}
                          className="px-2.5 py-1.5 rounded-xl bg-cyan-500/15 border border-cyan-400/35 text-cyan-200 text-xs font-semibold inline-flex items-center gap-1 hover:bg-cyan-500/25 cursor-pointer"
                          title="Ask Liya Baby about this file"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Ask Liya</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onUpdateFile(f.id, { starred: !f.starred })}
                        className="p-2 rounded-xl hover:bg-white/10 cursor-pointer"
                        title="Toggle Star"
                      >
                        <Star
                          className={`w-4 h-4 ${
                            f.starred ? 'text-amber-400 fill-amber-400' : 'text-slate-400'
                          }`}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdateFile(f.id, { inSafeFolder: !f.inSafeFolder })}
                        className="p-2 rounded-xl hover:bg-white/10 text-slate-400 hover:text-[#39FF14] cursor-pointer"
                        title={f.inSafeFolder ? 'Remove from Safe Folder' : 'Move to Safe Folder'}
                      >
                        <FolderLock className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteFile(f.id)}
                        className="p-2 rounded-xl hover:bg-rose-500/15 text-slate-400 hover:text-rose-400 cursor-pointer"
                        title="Delete"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </div>

      {showPinModal && (
        <SafeFolderPinModal
          savedPin="1234"
          onUnlock={() => {
            setSafeUnlocked(true);
            setShowPinModal(false);
            setFilter({ type: 'safe', label: 'Safe Folder' });
          }}
          onClose={() => setShowPinModal(false)}
        />
      )}

      {activeFile && activeFile.category === 'audio' && (
        <AudioPlayerModal file={activeFile} onClose={() => setActiveFile(null)} />
      )}

      {activeFile && activeFile.category === 'images' && (
        <ImageViewerModal
          file={activeFile}
          onToggleStar={() => {
            onUpdateFile(activeFile.id, { starred: !activeFile.starred });
            setActiveFile((prev) => (prev ? { ...prev, starred: !prev.starred } : null));
          }}
          onAskLiya={() => {
            askLiyaAboutFile(activeFile);
            setActiveFile(null);
          }}
          onClose={() => setActiveFile(null)}
        />
      )}

      {activeFile && activeFile.category === 'videos' && (
        <VideoPlayerModal file={activeFile} onClose={() => setActiveFile(null)} />
      )}

      {activeFile && activeFile.category === 'code' && (
        <CodeHtmlEditorModal
          file={activeFile}
          onSave={(newText) => {
            onUpdateFile(activeFile.id, { textContent: newText, size: newText.length });
            setActiveFile((prev) =>
              prev ? { ...prev, textContent: newText, size: newText.length } : null
            );
          }}
          onAskLiya={(text) => {
            askLiyaAboutFile(activeFile, text);
            setActiveFile(null);
          }}
          onClose={() => setActiveFile(null)}
        />
      )}

      {activeFile &&
        activeFile.category !== 'audio' &&
        activeFile.category !== 'images' &&
        activeFile.category !== 'videos' &&
        activeFile.category !== 'code' && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
            onClick={() => setActiveFile(null)}
          >
            <div
              className="w-full max-w-sm rounded-3xl border border-[#00F5D4]/30 bg-[#07111C] p-6 space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="text-base font-bold text-white truncate">{activeFile.name}</div>
              <div className="text-xs text-slate-400">
                Type: {activeFile.mimeType} • Size: {formatBytes(activeFile.size)}
              </div>
              {activeFile.dataUrl && (
                <a
                  href={activeFile.dataUrl}
                  download={activeFile.name}
                  className="block w-full text-center py-2.5 rounded-xl bg-[#00F5D4] text-slate-950 font-bold text-sm"
                >
                  Download File
                </a>
              )}
              <button
                type="button"
                onClick={() => setActiveFile(null)}
                className="w-full py-2 rounded-xl bg-white/10 text-white text-sm cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        )}
    </div>
  );
};
