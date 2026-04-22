import * as THREE from 'three';

/**
 * Hole Depth Ratio analyzer.
 *
 * Rule: drilled/molded hole depth should not exceed maxHoleDepthRatio ×
 * diameter. Deeper holes need specialty tooling and risk tool deflection.
 *
 * Detection approach (mesh-only, no feature recognition):
 *   1. Group triangles whose normals are near-perpendicular to a common axis.
 *   2. Cluster groups by projected centroid on the plane perpendicular to
 *      that axis — each cluster is a candidate cylindrical feature.
 *   3. Estimate diameter (2× median radial distance) and depth (axis extent).
 *   4. Flag clusters with depth / diameter > threshold.
 */

const MIN_CLUSTER_FACES = 20;
const AXIS_CANDIDATES = [
  new THREE.Vector3(1, 0, 0),
  new THREE.Vector3(0, 1, 0),
  new THREE.Vector3(0, 0, 1),
];

export default {
  id: 'hole-depth',
  name: 'Hole Depth Ratio',
  description:
    'Identifies cylindrical holes whose depth-to-diameter ratio exceeds a safe manufacturing limit.',
  defaultOptions: { maxHoleDepthRatio: 4 },

  analyze(geometry, stats, options) {
    const limit = options.maxHoleDepthRatio ?? this.defaultOptions.maxHoleDepthRatio;
    const pos = geometry.attributes.position.array;
    const norm = geometry.attributes.normal.array;
    const triCount = pos.length / 9;

    const flaggedFaces = new Set();
    const detectedHoles = [];

    for (const axis of AXIS_CANDIDATES) {
      // Faces whose normals are nearly perpendicular to this axis.
      const cylindricalFaces = [];
      const n = new THREE.Vector3();
      for (let i = 0; i < triCount; i++) {
        const o = i * 9;
        n.set(norm[o], norm[o + 1], norm[o + 2]).normalize();
        if (Math.abs(n.dot(axis)) < 0.2) cylindricalFaces.push(i);
      }

      if (cylindricalFaces.length < MIN_CLUSTER_FACES) continue;

      const bbSize = Math.max(...stats.boundingBox.size);
      const bin = Math.max(0.5, bbSize * 0.02);

      const buckets = new Map();
      const c = new THREE.Vector3();
      const proj = new THREE.Vector3();
      for (const triIdx of cylindricalFaces) {
        const o = triIdx * 9;
        c.set(
          (pos[o + 0] + pos[o + 3] + pos[o + 6]) / 3,
          (pos[o + 1] + pos[o + 4] + pos[o + 7]) / 3,
          (pos[o + 2] + pos[o + 5] + pos[o + 8]) / 3,
        );
        proj.copy(c).addScaledVector(axis, -c.dot(axis));
        const key = `${Math.round(proj.x / bin)},${Math.round(proj.y / bin)},${Math.round(proj.z / bin)}`;
        let arr = buckets.get(key);
        if (!arr) { arr = []; buckets.set(key, arr); }
        arr.push({ triIdx, centroid: c.clone(), axialPos: c.dot(axis) });
      }

      for (const group of buckets.values()) {
        if (group.length < MIN_CLUSTER_FACES) continue;

        let aMin = Infinity;
        let aMax = -Infinity;
        const sumCenter = new THREE.Vector3();
        for (const f of group) {
          if (f.axialPos < aMin) aMin = f.axialPos;
          if (f.axialPos > aMax) aMax = f.axialPos;
          const p = f.centroid.clone();
          p.addScaledVector(axis, -f.centroid.dot(axis));
          sumCenter.add(p);
        }
        sumCenter.multiplyScalar(1 / group.length);
        const depth = aMax - aMin;

        const radii = group
          .map((f) => {
            const p = f.centroid.clone();
            p.addScaledVector(axis, -f.centroid.dot(axis));
            return p.distanceTo(sumCenter);
          })
          .sort((x, y) => x - y);
        const medianR = radii[Math.floor(radii.length / 2)];
        const diameter = 2 * medianR;

        if (diameter < 1e-3) continue;

        const spread =
          radii[radii.length - 1] > 0
            ? (radii[radii.length - 1] - radii[0]) / medianR
            : 0;
        if (spread > 0.4) continue; // Too irregular to be a hole.

        const ratio = depth / diameter;
        if (ratio > limit) {
          const faceIdxs = group.map((f) => f.triIdx);
          for (const idx of faceIdxs) flaggedFaces.add(idx);
          detectedHoles.push({
            axis: [axis.x, axis.y, axis.z],
            depth: round(depth, 3),
            diameter: round(diameter, 3),
            ratio: round(ratio, 2),
            faceCount: faceIdxs.length,
          });
        }
      }
    }

    if (detectedHoles.length === 0) {
      return {
        passed: true,
        severity: 'none',
        title: 'Hole depth ratios OK',
        description: `No cylindrical holes exceed a depth-to-diameter ratio of ${limit}.`,
        impact: null,
        suggestion: null,
        faceIndices: [],
        metrics: { threshold: limit, holesDetected: 0 },
      };
    }

    const worst = Math.max(...detectedHoles.map((h) => h.ratio));
    const severity = worst > limit * 2 ? 'high' : worst > limit * 1.3 ? 'medium' : 'low';

    return {
      passed: false,
      severity,
      title: `${detectedHoles.length} deep hole${detectedHoles.length > 1 ? 's' : ''} detected`,
      description: `Found ${detectedHoles.length} cylindrical feature(s) with depth/diameter ratio > ${limit} (worst: ${worst.toFixed(2)}).`,
      impact:
        'Deep holes deflect standard twist drills, accumulate chips, and — in molded parts — require slender, break-prone core pins.',
      suggestion: `Reduce the depth, increase the diameter, or split the hole into stepped sections. Keep depth/diameter ≤ ${limit} when using standard tooling.`,
      faceIndices: [...flaggedFaces],
      metrics: {
        threshold: limit,
        holesDetected: detectedHoles.length,
        worstRatio: round(worst, 2),
      },
    };
  },
};

function round(v, n) {
  const f = Math.pow(10, n);
  return Math.round(v * f) / f;
}
