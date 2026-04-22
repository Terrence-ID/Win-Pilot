import * as THREE from 'three';

/**
 * Wall Thickness analyzer.
 *
 * Samples triangle centroids, casts a ray inward (opposite the face normal),
 * and measures the distance to the first back-face hit. Distances below the
 * threshold are flagged.
 *
 * Runs in a Web Worker via analyzeWorker.js. Sample cap keeps this fast
 * enough to fit inside a 5-second budget even on mid-range laptops.
 *
 * NOTE: relies on THREE.Mesh.prototype.raycast being patched with
 * acceleratedRaycast — done once in analyzeWorker.js.
 */

const SAMPLE_LIMIT = 2000;

export default {
  id: 'wall-thickness',
  name: 'Minimum Wall Thickness',
  description:
    'Detects walls thinner than the configured minimum. Thin walls risk warping, short-shots in molding, and poor 3D-print results.',
  defaultOptions: { minWallThickness: 1.0 },

  analyze(geometry, stats, options) {
    const threshold = options.minWallThickness ?? this.defaultOptions.minWallThickness;
    const pos = geometry.attributes.position.array;
    const norm = geometry.attributes.normal.array;
    const triCount = pos.length / 9;
    const step = Math.max(1, Math.floor(triCount / SAMPLE_LIMIT));

    const bbSize = Math.max(...stats.boundingBox.size);
    const eps = Math.max(1e-6, bbSize * 1e-6);

    const raycaster = new THREE.Raycaster();
    raycaster.firstHitOnly = true;
    raycaster.near = 0;
    raycaster.far = bbSize * 2;

    const mesh = new THREE.Mesh(geometry);
    const thinFaces = [];
    let minThickness = Infinity;
    let samplesTaken = 0;

    const centroid = new THREE.Vector3();
    const normal = new THREE.Vector3();
    const origin = new THREE.Vector3();
    const inward = new THREE.Vector3();

    for (let i = 0; i < triCount; i += step) {
      const o = i * 9;
      centroid.set(
        (pos[o + 0] + pos[o + 3] + pos[o + 6]) / 3,
        (pos[o + 1] + pos[o + 4] + pos[o + 7]) / 3,
        (pos[o + 2] + pos[o + 5] + pos[o + 8]) / 3,
      );
      normal.set(norm[o + 0], norm[o + 1], norm[o + 2]);
      const len = normal.length();
      if (len < 1e-9) continue;
      normal.divideScalar(len);

      origin.copy(centroid).addScaledVector(normal, -eps);
      inward.copy(normal).negate();

      raycaster.set(origin, inward);
      const hits = raycaster.intersectObject(mesh, false);
      if (hits.length === 0) continue;

      const d = hits[0].distance;
      samplesTaken++;
      if (d < minThickness) minThickness = d;
      if (d < threshold) thinFaces.push(i);
    }

    if (thinFaces.length === 0) {
      return {
        passed: true,
        severity: 'none',
        title: 'Wall thickness OK',
        description: `All ${samplesTaken} sampled walls are ≥ ${threshold.toFixed(2)} (min observed: ${fmt(minThickness)}).`,
        impact: null,
        suggestion: null,
        faceIndices: [],
        metrics: { samples: samplesTaken, minThickness: finiteOrNull(minThickness), threshold },
      };
    }

    const ratio = thinFaces.length / Math.max(1, samplesTaken);
    const deficit = (threshold - minThickness) / threshold;
    const severity = severityFromRatioAndDeficit(ratio, deficit);

    return {
      passed: false,
      severity,
      title: `Wall thinner than ${threshold.toFixed(2)}`,
      description: `Found ${thinFaces.length} of ${samplesTaken} sampled regions with wall thickness below ${threshold.toFixed(2)} (minimum observed: ${fmt(minThickness)}).`,
      impact:
        'Thin walls warp, crack under stress, and cause short-shots in injection molding. In FDM printing they may not be resolvable by the nozzle at all.',
      suggestion: `Thicken the flagged walls to at least ${threshold.toFixed(2)}, or reinforce with ribs/gussets. For decorative features, consider embossing instead of a through-wall.`,
      faceIndices: thinFaces,
      metrics: {
        samples: samplesTaken,
        minThickness: finiteOrNull(minThickness),
        affectedFaces: thinFaces.length,
        threshold,
      },
    };
  },
};

function fmt(v) { return Number.isFinite(v) ? v.toFixed(3) : 'n/a'; }
function finiteOrNull(v) { return Number.isFinite(v) ? v : null; }
function severityFromRatioAndDeficit(ratio, normalizedDeficit) {
  if (ratio > 0.15 || normalizedDeficit > 0.5) return 'high';
  if (ratio > 0.05 || normalizedDeficit > 0.2) return 'medium';
  return 'low';
}
