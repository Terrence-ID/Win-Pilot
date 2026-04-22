import * as THREE from 'three';

/**
 * Draft Angle analyzer.
 *
 * For molded parts, vertical walls (perpendicular to the pull direction)
 * need a small outward taper — the draft angle — so the part releases from
 * the mold. We use +Z as the default pull axis.
 */

export default {
  id: 'draft-angle',
  name: 'Draft Angle',
  description:
    'Flags near-vertical surfaces that would prevent release from an injection mold without added draft.',
  defaultOptions: { minDraftAngle: 3 },

  analyze(geometry, stats, options) {
    const minDraft = options.minDraftAngle ?? this.defaultOptions.minDraftAngle;
    const norm = geometry.attributes.normal.array;
    const triCount = norm.length / 9;
    const pullAxis = new THREE.Vector3(0, 0, 1);
    const faceNormal = new THREE.Vector3();

    const flagged = [];
    let minObserved = Infinity;

    for (let i = 0; i < triCount; i++) {
      const o = i * 9;
      faceNormal.set(norm[o + 0], norm[o + 1], norm[o + 2]).normalize();
      const cos = Math.abs(faceNormal.dot(pullAxis));
      const angleFromAxis = Math.acos(Math.min(1, cos)) * (180 / Math.PI);
      // Draft = how far the face tips away from vertical-to-pull. A face
      // parallel to the pull axis has draft = 0.
      const draft = 90 - angleFromAxis;

      if (draft < minObserved) minObserved = draft;
      if (draft < minDraft) flagged.push(i);
    }

    if (flagged.length === 0) {
      return {
        passed: true,
        severity: 'none',
        title: 'Draft angles OK',
        description: `All ${triCount} faces have at least ${minDraft}° of draft (min observed: ${minObserved.toFixed(2)}°).`,
        impact: null,
        suggestion: null,
        faceIndices: [],
        metrics: { threshold: minDraft, minObserved: roundN(minObserved, 3) },
      };
    }

    const ratio = flagged.length / triCount;
    const severity = ratio > 0.25 ? 'high' : ratio > 0.1 ? 'medium' : 'low';

    return {
      passed: false,
      severity,
      title: `${flagged.length} faces with insufficient draft`,
      description: `${flagged.length} of ${triCount} faces have less than ${minDraft}° draft relative to the +Z pull axis (min observed: ${minObserved.toFixed(2)}°).`,
      impact:
        'Parts without enough draft drag against the mold surface, causing scuffs, stuck parts, and premature mold wear.',
      suggestion: `Apply a ${minDraft}°–${minDraft + 2}° draft to the flagged walls. If the part is not molded, consider reorienting it so these walls are not perpendicular to the pull/print direction.`,
      faceIndices: flagged,
      metrics: {
        threshold: minDraft,
        minObserved: roundN(minObserved, 3),
        affectedFaces: flagged.length,
        totalFaces: triCount,
      },
    };
  },
};

function roundN(v, n) {
  if (!Number.isFinite(v)) return null;
  const f = Math.pow(10, n);
  return Math.round(v * f) / f;
}
