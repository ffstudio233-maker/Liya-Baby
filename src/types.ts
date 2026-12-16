export type OrbState = 'idle' | 'listening' | 'thinking' | 'speaking';

export type AppWorkspace = 'liya' | 'nexfile';

export type ChatModelId = 'gemini-4-hydrogen' | 'gemini-3.5-flash-lite';

export interface GroundedSource {
  url: string;
  title?: string;
}

export interface ChatAttachment {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  dataBase64?: string;
  textContent?: string;
  previewUrl?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: number;
  attachments?: ChatAttachment[];
  sources?: GroundedSource[];
  isError?: boolean;
  isStreaming?: boolean;
}

export interface ChatSession {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: ChatMessage[];
}

export type NexFileCategory =
  | 'downloads'
  | 'images'
  | 'videos'
  | 'audio'
  | 'documents'
  | 'code';

export interface NexFileItem {
  id: string;
  name: string;
  category: NexFileCategory;
  mimeType: string;
  size: number;
  updatedAt: number;
  folder: string;
  starred: boolean;
  inSafeFolder: boolean;
  dataUrl?: string;
  textContent?: string;
  isSynthSample?: boolean;
}
