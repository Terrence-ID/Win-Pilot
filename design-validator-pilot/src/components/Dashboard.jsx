import { CheckCircle2, AlertCircle, Triangle, Ruler, Box } from 'lucide-react';
import ScoreRing from './ScoreRing.jsx';
import IssueCard from './IssueCard.jsx';
import { SEVERITY_ORDER } from '../utils/severity.js';

export default function Dashboard({ result, focusedIssueId, onFocus, enriching }) {
  if (!result) return null;

  const { score, summary, meshStats, issues, passedRules } = result;
  const bb = meshStats?.boundingBox;

  const sortedIssues = [...issues].sort((a, b) => {
    const sr = SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity);
    if (sr !== 0) return sr;
    return (b.faceIndices?.length || 0) - (a.faceIndices?.length || 0);
  });

  return (
    <div className="fade-up space-y-5">
      <div className="panel-heavy relative overflow-hidden">
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-gold-400/60 to-transparent" />

        <div className="flex flex-col gap-6 p-5 sm:flex-row sm:items-center">
          <ScoreRing score={score} />
          <div className="flex-1">
            <div className="label-caps text-gold-300/80">Manufacturability Score</div>
            <h2 className="mt-1 font-display text-2xl italic leading-tight text-ink-50">
              {headline(score, summary)}
            </h2>
            <div className="mt-3 flex flex-wrap gap-4 text-sm">
              <Stat icon={<AlertCircle className="h-3.5 w-3.5" />} label="Issues" value={summary.failedRules} accent />
              <Stat icon={<CheckCircle2 className="h-3.5 w-3.5" />} label="Rules passed" value={summary.passedRules} />
              <Stat icon={<Triangle className="h-3.5 w-3.5" />} label="Triangles" value={meshStats.triangles.toLocaleString()} />
              {bb?.size && (
                <Stat
                  icon={<Ruler className="h-3.5 w-3.5" />}
                  label="Size"
                  value={bb.size.map((s) => s.toFixed(1)).join(' × ')}
                />
              )}
              {meshStats.volume != null && (
                <Stat icon={<Box className="h-3.5 w-3.5" />} label="Volume" value={`${meshStats.volume.toFixed(1)}³`} />
              )}
            </div>
          </div>
        </div>

        <div className="flex items-stretch divide-x divide-forest-700/60 border-t border-forest-700/60 text-xs">
          <SeverityCell label="Critical" count={summary.bySeverity.high} color="text-red-300" />
          <SeverityCell label="Warning" count={summary.bySeverity.medium} color="text-gold-300" />
          <SeverityCell label="Minor" count={summary.bySeverity.low} color="text-ink-100" />
          <div className="flex-1 px-4 py-2.5 text-right font-mono text-[11px] text-ink-200">
            Pilot · browser-only · {summary.totalRules} rules
          </div>
        </div>
      </div>

      {sortedIssues.length > 0 ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="label-caps text-gold-300/80">Detected Issues</div>
            <div className="text-xs text-ink-200">Click a card to highlight it on the model.</div>
          </div>
          <div className="space-y-2.5">
            {sortedIssues.map((issue) => (
              <IssueCard
                key={issue.id}
                issue={issue}
                focused={focusedIssueId === issue.id}
                onFocus={onFocus}
                enriching={enriching}
              />
            ))}
          </div>
        </div>
      ) : (
        <div className="panel flex items-center gap-3 p-5">
          <CheckCircle2 className="h-5 w-5 text-gold-300" />
          <div>
            <div className="font-display text-lg italic text-ink-50">No issues detected.</div>
            <div className="text-sm text-ink-200">
              Every active rule passed. Review the passed-rules section below for detail.
            </div>
          </div>
        </div>
      )}

      {passedRules?.length > 0 && (
        <details className="panel group">
          <summary className="flex cursor-pointer items-center justify-between px-4 py-3">
            <span className="label-caps text-gold-300/80">
              Passed Rules · {passedRules.length}
            </span>
            <span className="text-xs text-ink-200 group-open:hidden">Show</span>
            <span className="hidden text-xs text-ink-200 group-open:inline">Hide</span>
          </summary>
          <div className="space-y-1.5 border-t border-forest-700/50 px-4 py-3">
            {passedRules.map((r) => (
              <div key={r.id} className="flex items-start gap-2 text-sm">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 flex-none text-gold-400" />
                <div>
                  <span className="text-ink-50">{r.name}</span>
                  <span className="ml-2 text-xs text-ink-200">{r.description}</span>
                </div>
              </div>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}

function Stat({ icon, label, value, accent }) {
  return (
    <div className="flex items-center gap-2">
      <span className={accent ? 'text-gold-300' : 'text-ink-200'}>{icon}</span>
      <div>
        <div className="text-[10px] uppercase tracking-wider text-ink-200">{label}</div>
        <div className={`font-mono text-sm ${accent ? 'text-gold-200' : 'text-ink-50'}`}>{value}</div>
      </div>
    </div>
  );
}

function SeverityCell({ label, count, color }) {
  return (
    <div className="flex-1 px-4 py-2.5">
      <div className="text-[10px] uppercase tracking-[0.14em] text-ink-200">{label}</div>
      <div className={`font-mono text-base ${color}`}>{count}</div>
    </div>
  );
}

function headline(score, summary) {
  if (summary.failedRules === 0) return 'Cleared every rule. Ready to manufacture.';
  if (score >= 85) return 'Solid design. A couple of polish items to address.';
  if (score >= 65) return 'Functional, but several refinements recommended.';
  if (score >= 45) return 'Material DFM concerns — iterate before tooling.';
  return 'Significant manufacturability risk. Redesign recommended.';
}
