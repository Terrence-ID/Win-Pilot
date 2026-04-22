import { Settings2 } from 'lucide-react';

const FIELDS = [
  { key: 'minWallThickness', label: 'Min wall thickness', unit: 'mm', min: 0.1, max: 20, step: 0.1 },
  { key: 'minDraftAngle', label: 'Min draft angle', unit: '°', min: 0, max: 20, step: 0.5 },
  { key: 'maxOverhangAngle', label: 'Max overhang tilt', unit: '°', min: 10, max: 80, step: 1 },
  { key: 'minCornerAngle', label: 'Min internal corner', unit: '°', min: 5, max: 90, step: 1 },
  { key: 'maxHoleDepthRatio', label: 'Max hole depth ratio', unit: '×', min: 1, max: 15, step: 0.5 },
];

export default function RulePanel({ options, onChange }) {
  return (
    <div className="panel p-4">
      <div className="mb-3 flex items-center gap-2">
        <Settings2 className="h-3.5 w-3.5 text-gold-300" />
        <div className="label-caps text-gold-300">Analysis Rules</div>
      </div>

      <div className="space-y-3">
        {FIELDS.map((f) => (
          <div key={f.key}>
            <label className="mb-1 flex items-baseline justify-between text-xs text-ink-100">
              <span>{f.label}</span>
              <span className="font-mono text-[11px] text-gold-200">
                {options[f.key]}
                {f.unit}
              </span>
            </label>
            <input
              type="range"
              min={f.min}
              max={f.max}
              step={f.step}
              value={options[f.key]}
              onChange={(e) => onChange({ ...options, [f.key]: Number(e.target.value) })}
              className="h-1 w-full cursor-pointer appearance-none rounded-full bg-forest-700 accent-gold-400"
            />
          </div>
        ))}
      </div>
    </div>
  );
}
