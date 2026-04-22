import * as THREE from 'three';

/**
 * Overhang analyzer.
 *
 * For FDM 3D printing, faces whose downward-facing normal makes an angle
 * greater than ~45° from vertical need support material.
 *
 * A face's tilt-from-horizontal = 90° - (angle between face normal and -Z).
 * We flag downward-facing faces whose tilt is less than `maxOverhangAngle`.
 */

export default {
  id: 'overhang',
  name: 'Overhangs',
  description:
    'Flags downward-facing surfaces whose tilt from horizontal is below the self-supporting limit (typically 45° for FDM).',
  defaultOptions: { maxOverhangAngle: 45 },

  analyze(geometry, stats, options) {
    const limit = options.maxOverhangAngle ?? this.defaultOptions.maxOverhangAngle;
    const norm = geometry.attributes.normal.array;
    const triCount = norm.length / 9;
    const down = new THREE.Vector3(0, 0, -1);
    const n = new THREE.Vector3();

    const flagged = [];
    let worstTilt = Infinity;

    for (let i = 0; i < triCount; i++) {
      const o = i * 9;
      n.set(norm[o + 0], norm[o + 1], norm[o + 2]).normalize();
      if (n.z >= 0) continue; // Skip upward-facing faces.

      const cos = Math.min(1, Math.max(-1, n.dot(down)));
      const angleFromDown = Math.acos(cos) * (180 / Math.PI);
      const tiltFromHorizontal = 90 - angleFromDown;

      if (tiltFromHorizontal < limit) {
        flagged.push(i);
        if (tiltFromHorizontal < worstTilt) worstTilt = tiltFromHorizontal;
      }
    }

    if (flagged.length === 0) {
      return {
        passed: true,
        severity: 'none',
        title: 'No problem overhangs',
        description: `No downward-facing surfaces have a tilt below ${limit}° from horizontal.`,
        impact: null,
        suggestion: null,
        faceIndices: [],
        metrics: { threshold: limit, affectedFaces: 0 },
      };
    }

    const ratio = flagged.length / triCount;
    const severity = ratio > 0.2 ? 'high' : ratio > 0.08 ? 'medium' : 'low';

    return {
      passed: false,
      severity,
      title: `${flagged.length} overhanging faces detected`,
      description: `${flagged.length} downward-facing triangles tilt less than ${limit}° from horizontal (worst: ${worstTilt.toFixed(1)}°). These will require support material when FDM-printed in the current orientation.`,
      impact:
        'Unsupported overhangs sag or fail during FDM printing, add post-processing time for support removal, and leave rough underside surfaces.',
      suggestion:
        'Reorient the part so overhanging faces are better-supported, add chamfers/fillets to replace horizontal ceilings, or plan for support material during slicing.',
      faceIndices: flagged,
      metrics: {
        threshold: limit,
        worstTilt: roundN(worstTilt, 2),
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
