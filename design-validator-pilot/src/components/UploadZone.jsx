import { useCallback, useRef, useState } from 'react';
import { Upload, FileBox, X } from 'lucide-react';
import clsx from 'clsx';

export default function UploadZone({ file, onFile, onClear, progress, analyzing }) {
  const [dragActive, setDragActive] = useState(false);
  const inputRef = useRef(null);

  const handleFiles = useCallback(
    (files) => {
      if (!files || files.length === 0) return;
      const f = files[0];
      if (!f.name.toLowerCase().endsWith('.stl')) {
        alert('Only .stl files are supported in the pilot.');
        return;
      }
      onFile(f);
    },
    [onFile],
  );

  if (file) {
    return (
      <div className="panel flex items-center justify-between gap-3 px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-9 w-9 flex-none items-center justify-center rounded-md border border-gold-400/40 bg-forest-800/80 text-gold-300">
            <FileBox className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="truncate font-mono text-sm text-ink-50">{file.name}</div>
            <div className="text-xs text-ink-200">
              {(file.size / 1024).toFixed(1)} KB
              {analyzing && progress?.stage && ` · ${progress.stage}`}
            </div>
          </div>
        </div>
        {!analyzing && (
          <button
            className="rounded-md p-1.5 text-ink-200 transition hover:bg-forest-800 hover:text-gold-300"
            onClick={onClear}
            aria-label="Remove file"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      onDragEnter={(e) => { e.preventDefault(); setDragActive(true); }}
      onDragLeave={() => setDragActive(false)}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        setDragActive(false);
        handleFiles(e.dataTransfer.files);
      }}
      onClick={() => inputRef.current?.click()}
      className={clsx(
        'group relative cursor-pointer overflow-hidden rounded-lg border-2 border-dashed transition-all',
        'px-6 py-10 text-center',
        dragActive
          ? 'border-gold-400 bg-forest-800/60 shadow-gold-glow'
          : 'border-forest-700 bg-forest-900/40 hover:border-gold-400/60 hover:bg-forest-800/40',
      )}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".stl"
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-transparent via-gold-500/5 to-transparent opacity-0 transition-opacity group-hover:opacity-100" />
      <div className="relative">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-gold-400/40 bg-forest-800/70 text-gold-300 transition-transform group-hover:scale-110">
          <Upload className="h-5 w-5" />
        </div>
        <div className="font-display text-xl italic text-ink-50">
          Drop an <span className="text-gold-300">.stl</span> file
        </div>
        <div className="mt-1 text-xs text-ink-200">
          Runs entirely in your browser — files never leave your machine.
        </div>
      </div>
    </div>
  );
}
