'use client';

import { useState, useRef, useCallback } from 'react';
import { Send, Paperclip, Image, X, FileText, Loader2 } from 'lucide-react';
import { fileToBase64, readTextFile } from '@/lib/utils';

interface ChatInputProps {
  onSend: (content: string, images: string[], files: { name: string; content: string }[]) => void;
  isLoading: boolean;
}

export default function ChatInput({ onSend, isLoading }: ChatInputProps) {
  const [input, setInput] = useState('');
  const [images, setImages] = useState<{ name: string; base64: string; mimeType: string }[]>([]);
  const [files, setFiles] = useState<{ name: string; content: string }[]>([]);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  const adjustHeight = useCallback(() => {
    const el = textareaRef.current;
    if (el) {
      el.style.height = '0';
      el.style.height = Math.min(el.scrollHeight, 200) + 'px';
    }
  }, []);

  const handleSend = () => {
    const content = input.trim();
    if (!content && images.length === 0 && files.length === 0) return;
    onSend(
      content,
      images.map((i) => i.base64),
      files
    );
    setInput('');
    setImages([]);
    setFiles([]);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const { base64, mimeType } = await fileToBase64(file);
    setImages((prev) => [...prev, { name: file.name, base64, mimeType }]);
    if (imageInputRef.current) imageInputRef.current.value = '';
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const content = await readTextFile(file);
    setFiles((prev) => [...prev, { name: file.name, content }]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const removeImage = (idx: number) => {
    setImages((prev) => prev.filter((_, i) => i !== idx));
  };

  const removeFile = (idx: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const hasAttachments = images.length > 0 || files.length > 0;

  return (
    <div className="border-t border-zinc-800 bg-zinc-950 p-4">
      {hasAttachments && (
        <div className="flex flex-wrap gap-2 mb-3">
          {images.map((img, idx) => (
            <div key={idx} className="relative group">
              <img
                src={`data:${img.mimeType};base64,${img.base64}`}
                alt={img.name}
                className="h-16 w-16 object-cover rounded-lg border border-zinc-700"
              />
              <button
                onClick={() => removeImage(idx)}
                className="absolute -top-1 -right-1 p-0.5 bg-red-600 rounded-full text-white opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <X size={10} />
              </button>
            </div>
          ))}
          {files.map((f, idx) => (
            <div
              key={idx}
              className="relative group flex items-center gap-1 px-2 py-1 bg-zinc-800 rounded-lg border border-zinc-700 text-xs text-zinc-300"
            >
              <FileText size={12} />
              <span className="max-w-[120px] truncate">{f.name}</span>
              <button
                onClick={() => removeFile(idx)}
                className="ml-1 text-zinc-500 hover:text-red-400"
              >
                <X size={10} />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-end gap-2">
        <div className="flex gap-1">
          <button
            onClick={() => imageInputRef.current?.click()}
            className="p-2 hover:bg-zinc-800 rounded-lg text-zinc-500 hover:text-zinc-300 transition-colors"
            title="Attach image"
          >
            <Image size={18} />
          </button>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="p-2 hover:bg-zinc-800 rounded-lg text-zinc-500 hover:text-zinc-300 transition-colors"
            title="Attach file"
          >
            <Paperclip size={18} />
          </button>
        </div>

        <input
          ref={imageInputRef}
          type="file"
          accept="image/*"
          onChange={handleImageUpload}
          className="hidden"
        />
        <input
          ref={fileInputRef}
          type="file"
          accept=".txt,.md,.js,.ts,.tsx,.jsx,.py,.json,.csv,.html,.css,.yaml,.yml,.xml,.pdf"
          onChange={handleFileUpload}
          className="hidden"
        />

        <textarea
          ref={textareaRef}
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            adjustHeight();
          }}
          onKeyDown={handleKeyDown}
          placeholder="Type a message... (Shift+Enter for new line)"
          rows={1}
          className="flex-1 bg-zinc-900 border border-zinc-700 rounded-xl px-4 py-2.5 text-sm text-zinc-200 outline-none focus:border-blue-500 resize-none placeholder:text-zinc-500 max-h-[200px]"
        />

        <button
          onClick={handleSend}
          disabled={isLoading || (!input.trim() && images.length === 0 && files.length === 0)}
          className="p-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-xl text-white transition-colors"
        >
          {isLoading ? (
            <Loader2 size={18} className="animate-spin" />
          ) : (
            <Send size={18} />
          )}
        </button>
      </div>
    </div>
  );
}
