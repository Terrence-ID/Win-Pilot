import { useState } from 'react';
import { Sparkles, Eye, EyeOff, Trash2 } from 'lucide-react';

export default function ApiKeyPanel({
  apiKey,
  onKeyChange,
  model,
  onModelChange,
  enrichEnabled,
  onEnrichChange,
  enriching,
}) {
  const [revealed, setRevealed] = useState(false);
  const [draft, setDraft] = useState(apiKey || '');
  const hasKey = Boolean(apiKey);

  const save = () => {
    onKeyChange(draft.trim());
  };

  const clear = () => {
    setDraft('');
    onKeyChange('');
  };

  return (
    <div className="panel p-4">
      <div className="mb-3 flex items-center gap-2">
        <Sparkles className="h-3.5 w-3.5 text-gold-300" />
        <div className="label-caps text-gold-300">AI Explanations</div>
      </div>

      <p className="mb-3 text-[11px] leading-relaxed text-ink-200">
        Optionally generate plain-English guidance for each issue. Your API
        key is kept in this browser session only — it's sent directly to
        OpenAI and never to any other server.
      </p>

      <label className="mb-1 block text-[11px] uppercase tracking-[0.14em] text-ink-200">
        OpenAI API key
      </label>
      <div className="flex gap-1.5">
        <div className="relative flex-1">
          <input
            type={revealed ? 'text' : 'password'}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="sk-…"
            className="input-text pr-8 font-mono text-xs"
            autoComplete="off"
          />
          <button
            type="button"
            onClick={() => setRevealed((r) => !r)}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-ink-200 hover:text-gold-300"
            aria-label={revealed ? 'Hide key' : 'Reveal key'}
          >
            {revealed ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
          </button>
        </div>
        <button
          className="btn-ghost px-3"
          onClick={save}
          disabled={!draft.trim() || draft === apiKey}
        >
          Save
        </button>
        {hasKey && (
          <button
            className="rounded-md border border-forest-700 px-2.5 text-ink-200 transition hover:border-red-400/60 hover:text-red-300"
            onClick={clear}
            aria-label="Clear key"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {hasKey && (
        <>
          <label className="mt-3 mb-1 block text-[11px] uppercase tracking-[0.14em] text-ink-200">
            Model
          </label>
          <input
            type="text"
            value={model}
            onChange={(e) => onModelChange(e.target.value)}
            placeholder="gpt-4o-mini"
            className="input-text font-mono text-xs"
          />

          <div className="divider my-3" />

          <label className="flex cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              checked={enrichEnabled}
              onChange={(e) => onEnrichChange(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-gold-400"
            />
            <span className="flex-1">
              <span className="text-sm text-ink-50">
                Generate explanations after analysis
              </span>
              <span className="mt-0.5 block text-[11px] text-ink-200">
                {enriching
                  ? 'Calling OpenAI…'
                  : 'Runs once per issue. Uses ~200 tokens per call.'}
              </span>
            </span>
          </label>
        </>
      )}

      {!hasKey && (
        <p className="mt-2 text-[11px] italic text-ink-200">
          No key saved — AI explanations are disabled. The rule-based analysis
          still runs fully offline.
        </p>
      )}
    </div>
  );
}
