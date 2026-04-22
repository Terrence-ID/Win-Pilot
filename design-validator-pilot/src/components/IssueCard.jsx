import { useState } from 'react';
import { ChevronDown, Sparkles, Target, AlertCircle } from 'lucide-react';
import clsx from 'clsx';
import { severityPillClass, SEVERITY_LABEL } from '../utils/severity.js';

export default function IssueCard({ issue, focused, onFocus, enriching }) {
  const [expanded, setExpanded] = useState(focused);

  const toggle = () => {
    const next = !expanded;
    setExpanded(next);
    if (next) onFocus?.(issue.id);
    else onFocus?.(null);
  };

  return (
    <div
      className={clsx(
        'panel overflow-hidden transition-all',
        focused && 'border-gold-400/60 shadow-gold-glow',
      )}
    >
      <button
        type="button"
        onClick={toggle}
        className="flex w-full items-start gap-3 px-4 py-3 text-left"
      >
        <div
          className={clsx(
            'mt-1 h-2.5 w-2.5 flex-none rounded-full',
            issue.severity === 'high' && 'bg-red-400',
            issue.severity === 'medium' && 'bg-gold-300',
            issue.severity === 'low' && 'bg-ink-200',
            issue.severity === 'none' && 'bg-forest-500',
          )}
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className={severityPillClass(issue.severity)}>
              {SEVERITY_LABEL[issue.severity]}
            </span>
            <span className="text-[11px] uppercase tracking-[0.12em] text-ink-200">
              {issue.ruleName || issue.ruleId}
            </span>
          </div>
          <div className="mt-1 font-display text-lg leading-tight text-ink-50">
            {issue.title}
          </div>
          <div className="mt-1 line-clamp-2 text-sm text-ink-100/90">
            {issue.description}
          </div>
        </div>
        <ChevronDown
          className={clsx(
            'mt-1 h-4 w-4 flex-none text-ink-200 transition-transform',
            expanded && 'rotate-180 text-gold-300',
          )}
        />
      </button>

      {expanded && (
        <div className="fade-up space-y-4 border-t border-forest-700/50 bg-forest-950/40 px-4 py-4">
          {issue.impact && (
            <Section label="Impact" icon={<Target className="h-3.5 w-3.5" />} body={issue.impact} />
          )}
          {issue.suggestion && <Section label="Suggested Fix" body={issue.suggestion} accent />}

          {(issue.aiExplanation || enriching || issue.aiExplanationError) && (
            <div className="rounded-md border border-gold-400/30 bg-gold-900/10 p-3">
              <div className="mb-1.5 flex items-center gap-1.5 text-[11px] uppercase tracking-[0.14em] text-gold-300">
                <Sparkles className="h-3 w-3" />
                AI Analysis
              </div>
              {issue.aiExplanation ? (
                <div className="whitespace-pre-wrap text-sm text-ink-100">
                  {issue.aiExplanation}
                </div>
              ) : issue.aiExplanationError ? (
                <div className="flex items-start gap-1.5 text-xs text-red-300">
                  <AlertCircle className="mt-0.5 h-3 w-3 flex-none" />
                  {issue.aiExplanationError}
                </div>
              ) : (
                <div className="shimmer h-12 rounded bg-forest-800/40" />
              )}
            </div>
          )}

          <MetricGrid metrics={issue.metrics} />

          <div className="flex items-center justify-between pt-1">
            <span className="font-mono text-[11px] text-ink-200">
              {issue.faceIndices?.length || 0} faces flagged
            </span>
            <button
              className="btn-ghost"
              onClick={(e) => {
                e.stopPropagation();
                onFocus?.(focused ? null : issue.id);
              }}
            >
              {focused ? 'Show all' : 'Isolate in viewer'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function Section({ label, body, icon, accent }) {
  return (
    <div>
      <div
        className={clsx(
          'mb-1 flex items-center gap-1.5 text-[11px] uppercase tracking-[0.14em]',
          accent ? 'text-gold-300' : 'text-ink-200',
        )}
      >
        {icon}
        {label}
      </div>
      <div className="text-sm leading-relaxed text-ink-100">{body}</div>
    </div>
  );
}

function MetricGrid({ metrics }) {
  if (!metrics) return null;
  const entries = Object.entries(metrics).filter(([, v]) => typeof v !== 'object' || v === null);
  if (entries.length === 0) return null;

  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {entries.map(([k, v]) => (
        <div
          key={k}
          className="rounded-md border border-forest-700/60 bg-forest-950/60 px-2.5 py-1.5"
        >
          <div className="text-[10px] uppercase tracking-wider text-ink-200">{humanize(k)}</div>
          <div className="font-mono text-sm text-gold-200">{formatValue(v)}</div>
        </div>
      ))}
    </div>
  );
}

function humanize(k) {
  return k.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase()).trim();
}

function formatValue(v) {
  if (v == null) return '—';
  if (typeof v === 'boolean') return v ? 'yes' : 'no';
  if (typeof v === 'number') {
    if (Math.abs(v) < 0.01 && v !== 0) return v.toExponential(2);
    return v.toFixed(v % 1 === 0 ? 0 : 2);
  }
  return String(v);
}
