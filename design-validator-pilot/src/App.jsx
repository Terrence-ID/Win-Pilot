import { useEffect, useRef, useState } from 'react';
import { Play, RefreshCw, AlertTriangle, Sparkles } from 'lucide-react';
import UploadZone from './components/UploadZone.jsx';
import Viewer from './components/Viewer.jsx';
import Dashboard from './components/Dashboard.jsx';
import RulePanel from './components/RulePanel.jsx';
import ApiKeyPanel from './components/ApiKeyPanel.jsx';
import { useAnalysis } from './hooks/useAnalysis.js';
import {
  getStoredKey,
  setStoredKey,
  getStoredModel,
  setStoredModel,
  enrichIssues,
} from './utils/openai.js';

const DEFAULT_OPTIONS = {
  minWallThickness: 1.0,
  minDraftAngle: 3,
  maxOverhangAngle: 45,
  minCornerAngle: 30,
  maxHoleDepthRatio: 4,
};

export default function App() {
  const [file, setFile] = useState(null);
  const [options, setOptions] = useState(DEFAULT_OPTIONS);
  const [focusedIssueId, setFocusedIssueId] = useState(null);

  // AI state
  const [apiKey, setApiKey] = useState(getStoredKey());
  const [aiModel, setAiModel] = useState(getStoredModel());
  const [enrichEnabled, setEnrichEnabled] = useState(Boolean(getStoredKey()));
  const [enriching, setEnriching] = useState(false);
  const [enrichTick, setEnrichTick] = useState(0); // force re-render as AI fills in issues
  const enrichAbortRef = useRef(null);

  const { result, loading, progress, error, run, reset } = useAnalysis();

  useEffect(() => {
    reset();
    setFocusedIssueId(null);
  }, [file, reset]);

  const handleAnalyze = async () => {
    if (!file) return;
    // Cancel any in-flight AI enrichment from a previous run.
    enrichAbortRef.current?.abort();

    try {
      const res = await run(file, options);
      if (enrichEnabled && apiKey && res?.issues?.length) {
        runEnrichment(res);
      }
    } catch {
      /* surfaced via `error` */
    }
  };

  const runEnrichment = async (res) => {
    setEnriching(true);
    const controller = new AbortController();
    enrichAbortRef.current = controller;
    try {
      await enrichIssues(res, {
        apiKey,
        model: aiModel,
        signal: controller.signal,
        onProgress: () => setEnrichTick((t) => t + 1),
      });
    } catch (err) {
      if (err.name !== 'AbortError') {
        // eslint-disable-next-line no-console
        console.warn('AI enrichment failed:', err);
      }
    } finally {
      setEnriching(false);
      setEnrichTick((t) => t + 1);
    }
  };

  const handleKeyChange = (key) => {
    setApiKey(key);
    setStoredKey(key);
    if (!key) setEnrichEnabled(false);
  };

  const handleModelChange = (m) => {
    setAiModel(m);
    setStoredModel(m);
  };

  // Re-running enrichment manually (e.g., after changing the key).
  const retryEnrich = () => {
    if (!result || !apiKey) return;
    runEnrichment(result);
  };

  const pct = progress?.pct;
  const stage = progress?.stage;

  return (
    <div className="min-h-screen">
      <Header />

      <main className="mx-auto max-w-[1600px] px-4 pb-20 pt-6 sm:px-6 lg:px-10">
        {!file && !result && <IntroHero />}

        <div className="mt-6 grid gap-6 lg:grid-cols-[320px_1fr]">
          {/* Left column */}
          <div className="space-y-4">
            <UploadZone
              file={file}
              onFile={setFile}
              onClear={() => {
                setFile(null);
                reset();
                setFocusedIssueId(null);
              }}
              progress={progress}
              analyzing={loading}
            />

            <button
              className="btn-primary w-full"
              onClick={handleAnalyze}
              disabled={!file || loading}
            >
              {loading ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  {stage ? `${stage}${pct != null ? ` · ${Math.round(pct * 100)}%` : ''}` : 'Analyzing…'}
                </>
              ) : result ? (
                <>
                  <RefreshCw className="h-4 w-4" />
                  Re-run analysis
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" />
                  Run validation
                </>
              )}
            </button>

            {loading && pct != null && (
              <div className="h-1 w-full overflow-hidden rounded-full bg-forest-800">
                <div
                  className="h-full bg-gold-400 transition-all duration-200"
                  style={{ width: `${Math.round(pct * 100)}%` }}
                />
              </div>
            )}

            {error && (
              <div className="panel flex items-start gap-2 border-red-500/40 bg-red-950/30 p-3 text-sm text-red-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 flex-none" />
                <div>{error}</div>
              </div>
            )}

            {result && apiKey && !enriching && !result.issues.some((i) => i.aiExplanation) && enrichEnabled && (
              <button className="btn-ghost w-full" onClick={retryEnrich}>
                <Sparkles className="h-4 w-4" />
                Generate AI explanations
              </button>
            )}

            <RulePanel options={options} onChange={setOptions} />

            <ApiKeyPanel
              apiKey={apiKey}
              onKeyChange={handleKeyChange}
              model={aiModel}
              onModelChange={handleModelChange}
              enrichEnabled={enrichEnabled}
              onEnrichChange={setEnrichEnabled}
              enriching={enriching}
            />

            <MetaPanel />
          </div>

          {/* Right column */}
          <div className="space-y-5">
            <div className="h-[520px] lg:h-[calc(100vh-220px)] lg:min-h-[520px]">
              <Viewer
                geometryPayload={result?.geometry}
                issues={result?.issues || []}
                focusedIssueId={focusedIssueId}
                empty={!file}
              />
            </div>

            {loading && !result && <AnalyzingSkeleton />}
            {result && (
              <Dashboard
                key={enrichTick /* re-render when AI fills in */}
                result={result}
                focusedIssueId={focusedIssueId}
                onFocus={setFocusedIssueId}
                enriching={enriching}
              />
            )}
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}

/* ---------- sub-views -------------------------------------------------------- */

function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-forest-700/50 bg-forest-950/80 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1600px] items-center justify-between px-4 py-3 sm:px-6 lg:px-10">
        <div className="flex items-center gap-3">
          <Monogram />
          <div>
            <div className="font-display text-xl italic leading-none text-ink-50">
              Design <span className="text-gold-300">Validator</span>
            </div>
            <div className="label-caps mt-1 text-gold-300/70">
              Pilot · Browser-native DFM review
            </div>
          </div>
        </div>

        <div className="hidden items-center gap-2 font-mono text-[11px] text-ink-200 sm:flex">
          <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-gold-400" />
          v0.3 pilot · files stay on your device
        </div>
      </div>
    </header>
  );
}

function Monogram() {
  return (
    <div className="relative flex h-10 w-10 items-center justify-center">
      <svg viewBox="0 0 40 40" className="h-full w-full">
        <defs>
          <linearGradient id="mg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#e4c559" />
            <stop offset="100%" stopColor="#8e6f1f" />
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="36" height="36" rx="6" fill="#0a2318" stroke="url(#mg)" strokeWidth="1.2" />
        <path
          d="M12 12 L12 28 L20 28 M20 12 L28 20 L20 28"
          fill="none"
          stroke="url(#mg)"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

function IntroHero() {
  return (
    <section className="relative overflow-hidden rounded-xl border border-forest-700/60 bg-gradient-to-br from-forest-900/70 via-forest-900/40 to-forest-800/30 px-6 py-10 sm:px-10 sm:py-14">
      <CornerMark className="left-3 top-3" />
      <CornerMark className="right-3 top-3 rotate-90" />
      <CornerMark className="bottom-3 left-3 -rotate-90" />
      <CornerMark className="bottom-3 right-3 rotate-180" />

      <div className="grid items-center gap-8 lg:grid-cols-[1.4fr_1fr]">
        <div>
          <div className="label-caps mb-3 text-gold-300/80">
            Pilot · Browser-native · Zero setup
          </div>
          <h1 className="font-display text-5xl italic leading-[1.05] text-ink-50 sm:text-6xl">
            Catch manufacturability issues{' '}
            <span className="text-gold-300">before</span> the tooling does.
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-ink-100">
            Drop an STL exported from SolidWorks, Fusion 360, Onshape, or any
            CAD tool. Get a scored report on wall thickness, draft, overhangs,
            undercuts, sharp corners, and hole depth — typically in under
            five seconds. Every calculation runs in this browser tab; nothing
            is uploaded anywhere.
          </p>

          <div className="mt-6 flex flex-wrap gap-4 text-xs text-ink-100">
            <Feature k="01" label="7 DFM rules" />
            <Feature k="02" label="Web Worker" />
            <Feature k="03" label="No servers" />
            <Feature k="04" label="Optional AI" />
          </div>
        </div>

        <div className="relative hidden lg:block">
          <Schematic />
        </div>
      </div>
    </section>
  );
}

function Feature({ k, label }) {
  return (
    <div className="flex items-center gap-2">
      <span className="font-mono text-gold-400">{k}</span>
      <span>{label}</span>
    </div>
  );
}

function CornerMark({ className = '' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`pointer-events-none absolute h-4 w-4 text-gold-400/50 ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="1"
    >
      <path d="M2 10 L2 2 L10 2" strokeLinecap="round" />
    </svg>
  );
}

function Schematic() {
  return (
    <div className="relative h-64 w-full">
      <svg viewBox="0 0 400 300" className="h-full w-full">
        <defs>
          <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#123d29" strokeWidth="0.5" />
          </pattern>
        </defs>
        <rect width="400" height="300" fill="url(#grid)" opacity="0.5" />

        <g stroke="#d4ae37" strokeWidth="1.2" fill="none" opacity="0.9">
          <path d="M120 180 L200 140 L280 180 L200 220 Z" />
          <path d="M120 180 L120 100 L200 60 L200 140" />
          <path d="M200 60 L280 100 L280 180" />
          <path d="M120 100 L200 140 L280 100" opacity="0.4" strokeDasharray="3 3" />
          <path d="M200 60 L200 140" opacity="0.4" strokeDasharray="3 3" />
        </g>

        <g stroke="#8e6f1f" strokeWidth="0.7" fill="none">
          <path d="M90 100 L90 180" />
          <path d="M85 100 L95 100 M85 180 L95 180" />
          <text x="75" y="145" fill="#e4c559" fontSize="11" fontFamily="ui-monospace" textAnchor="end">H</text>
          <path d="M120 240 L280 240" />
          <path d="M120 235 L120 245 M280 235 L280 245" />
          <text x="200" y="260" fill="#e4c559" fontSize="11" fontFamily="ui-monospace" textAnchor="middle">W</text>
        </g>

        <g>
          <circle cx="250" cy="165" r="10" fill="none" stroke="#f87171" strokeWidth="1.2" />
          <circle cx="250" cy="165" r="3" fill="#f87171" />
          <path d="M260 160 L320 140" stroke="#f87171" strokeWidth="0.8" />
          <text x="325" y="143" fill="#f87171" fontSize="10" fontFamily="ui-monospace">thin wall</text>
        </g>
      </svg>
    </div>
  );
}

function AnalyzingSkeleton() {
  return (
    <div className="panel-heavy overflow-hidden p-5">
      <div className="shimmer mb-4 h-8 w-1/3 rounded bg-forest-800/50" />
      <div className="shimmer mb-2 h-4 w-2/3 rounded bg-forest-800/50" />
      <div className="shimmer h-4 w-1/2 rounded bg-forest-800/50" />
      <div className="mt-6 space-y-2">
        <div className="shimmer h-14 rounded bg-forest-800/50" />
        <div className="shimmer h-14 rounded bg-forest-800/50" />
        <div className="shimmer h-14 rounded bg-forest-800/50" />
      </div>
    </div>
  );
}

function MetaPanel() {
  return (
    <div className="panel p-4 text-xs text-ink-200">
      <div className="label-caps mb-2 text-gold-300/80">About the pilot</div>
      <p className="leading-relaxed">
        This is the client-only pilot build. STL parsing, BVH construction,
        and all seven analyzers run in a Web Worker inside your browser. No
        files leave this tab unless you explicitly enable AI explanations.
      </p>
      <div className="divider my-3" />
      <div className="space-y-1 font-mono text-[11px]">
        <div>
          <span className="text-ink-200/70">Engine</span>{' '}
          <span className="text-gold-200">three-mesh-bvh</span>
        </div>
        <div>
          <span className="text-ink-200/70">Rules</span>{' '}
          <span className="text-gold-200">7 active (clearance skipped for STL)</span>
        </div>
        <div>
          <span className="text-ink-200/70">Format</span>{' '}
          <span className="text-gold-200">.stl</span>
          <span className="text-ink-200/50"> · STEP in full build</span>
        </div>
      </div>
    </div>
  );
}

function Footer() {
  return (
    <footer className="border-t border-forest-700/50 bg-forest-950/60 py-6">
      <div className="mx-auto flex max-w-[1600px] flex-col items-start justify-between gap-3 px-4 text-xs text-ink-200 sm:flex-row sm:items-center sm:px-6 lg:px-10">
        <div className="flex items-center gap-2">
          <span className="font-display italic text-ink-100">Design Validator</span>
          <span className="text-ink-200/60">— rule-based DFM, runs in your browser</span>
        </div>
        <div className="flex flex-wrap items-center gap-5 font-mono text-[11px]">
          <span>React · Vite · Three.js</span>
          <span>three-mesh-bvh</span>
          <span className="text-gold-300/70">v0.3.0-pilot</span>
        </div>
      </div>
    </footer>
  );
}
