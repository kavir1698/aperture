'use client';

import { useEffect, useState } from 'react';
import { FolderOpen, Check } from 'lucide-react';

export default function DataFileConfig() {
  const [filePath, setFilePath] = useState('');
  const [inputPath, setInputPath] = useState('');
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/data')
      .then((res) => res.json())
      .then(({ filePath: path }: { filePath: string }) => {
        setFilePath(path);
        setInputPath(path);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async () => {
    const trimmed = inputPath.trim();
    if (!trimmed || trimmed === filePath) return;

    const res = await fetch('/api/data');
    const { data } = await res.json();
    const payload = { ...data, newPath: trimmed };

    const putRes = await fetch('/api/data', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const result = await putRes.json();

    if (result.ok !== false) {
      setFilePath(result.filePath || trimmed);
      setSaved(true);
      setTimeout(() => setSaved(false), 1500);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 text-sm font-medium text-zinc-400 uppercase tracking-wider">
        <FolderOpen size={14} />
        Data File
      </div>
      <p className="text-xs text-zinc-500">
        Settings and chat history are saved to this file. Change the path to store data in a custom location.
      </p>
      {loading ? (
        <div className="text-xs text-zinc-600">Loading...</div>
      ) : (
        <div className="flex gap-2">
          <input
            type="text"
            value={inputPath}
            onChange={(e) => setInputPath(e.target.value)}
            placeholder="C:\path\to\aperture-data.json"
            className="flex-1 bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-zinc-200 outline-none focus:border-blue-500 transition-colors font-mono"
            spellCheck={false}
          />
          <button
            onClick={handleSave}
            disabled={!inputPath.trim() || inputPath.trim() === filePath}
            className="px-3 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg text-white text-sm transition-colors flex items-center gap-1 shrink-0"
          >
            {saved ? <Check size={14} /> : 'Save'}
          </button>
        </div>
      )}
    </div>
  );
}
