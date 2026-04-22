import * as THREE from 'three';

/**
 * Sharp Internal Corners analyzer.
 *
 * Two adjacent triangles that share an edge form a dihedral angle. If that
 * angle is concave (pointing into the solid) and small, it's a stress
 * concentrator — a common origin of fatigue cracks.
 *
 * Method:
 *   1. Merge duplicated STL vertices by position-quantized hashing.
 *   2. Build an edge → adjacent-face map.
 *   3. For each shared edge, compute the dihedral angle between the two faces.
 *   4. Determine concavity: is face j's centroid on the side n_i points toward?
 *   5. Flag concave edges whose interior angle is below `minCornerAngle`.
 */

export default {
  id: 'sharp-corners',
  name: 'Sharp Internal Corners',
  description:
    'Finds concave edges with small dihedral angles. Sharp internal corners are stress concentrators that crack under load.',
  defaultOptions: { minCornerAngle: 30 },

  analyze(geometry, stats, options) {
    const threshold = options.minCornerAngle ?? this.defaultOptions.minCornerAngle;
    const pos = geometry.attributes.position.array;
    const norm = geometry.attributes.normal.array;
    const triCount = pos.length / 9;

    const size = Math.max(...stats.boundingBox.size);
    const quantum = Math.max(1e-5, size * 1e-6);
    const key = (x, y, z) =>
      `${Math.round(x / quantum)},${Math.round(y / quantum)},${Math.round(z / quantum)}`;

    // Map duplicated STL vertices to unique IDs.
    const vertToId = new Map();
    const triVerts = new Uint32Array(triCount * 3);
    let nextId = 0;
    for (let i = 0; i < triCount; i++) {
      for (let v = 0; v < 3; v++) {
        const o = i * 9 + v * 3;
        const k = key(pos[o], pos[o + 1], pos[o + 2]);
        let id = vertToId.get(k);
        if (id === undefined) {
          id = nextId++;
          vertToId.set(k, id);
        }
        triVerts[i * 3 + v] = id;
      }
    }

    // Build edge map.
    const edgeMap = new Map();
    const edgeKey = (a, b) => (a < b ? `${a}_${b}` : `${b}_${a}`);

    for (let i = 0; i < triCount; i++) {
      const a = triVerts[i * 3 + 0];
      const b = triVerts[i * 3 + 1];
      const c = triVerts[i * 3 + 2];
      for (const [u, v] of [[a, b], [b, c], [c, a]]) {
        const k = edgeKey(u, v);
        let arr = edgeMap.get(k);
        if (!arr) { arr = []; edgeMap.set(k, arr); }
        arr.push(i);
      }
    }

    const n1 = new THREE.Vector3();
    const n2 = new THREE.Vector3();
    const centroid1 = new THREE.Vector3();
    const centroid2 = new THREE.Vector3();
    const delta = new THREE.Vector3();
    const flaggedFaces = new Set();
    let sharpestAngle = 180;
    let sharpCount = 0;

    for (const tris of edgeMap.values()) {
      if (tris.length !== 2) continue; // Skip boundary/non-manifold edges.

      const [i, j] = tris;
      faceNormal(i, norm, n1);
      faceNormal(j, norm, n2);

      const cos = Math.min(1, Math.max(-1, n1.dot(n2)));
      const dihedral = Math.acos(cos) * (180 / Math.PI);
      const cornerAngle = 180 - dihedral;

      faceCentroid(i, pos, centroid1);
      faceCentroid(j, pos, centroid2);
      delta.subVectors(centroid2, centroid1);
      const concave = n1.dot(delta) > 0;

      if (concave && cornerAngle < threshold) {
        flaggedFaces.add(i);
        flaggedFaces.add(j);
        sharpCount++;
        if (cornerAngle < sharpestAngle) sharpestAngle = cornerAngle;
      }
    }

    if (sharpCount === 0) {
      return {
        passed: true,
        severity: 'none',
        title: 'No sharp internal corners',
        description: `No concave edges fold tighter than ${threshold}°.`,
        impact: null,
        suggestion: null,
        faceIndices: [],
        metrics: { threshold, affectedEdges: 0 },
      };
    }

    const severity =
      sharpestAngle < threshold * 0.5 ? 'high' : sharpestAngle < threshold * 0.75 ? 'medium' : 'low';

    return {
      passed: false,
      severity,
      title: `${sharpCount} sharp internal corner${sharpCount > 1 ? 's' : ''}`,
      description: `Detected ${sharpCount} concave edges with interior angles below ${threshold}° (sharpest: ${sharpestAngle.toFixed(1)}°).`,
      impact:
        'Sharp internal corners concentrate stress and are the most common origin of fatigue cracks. They are also difficult to machine and can trap material in molded parts.',
      suggestion:
        'Add fillets (internal radii) to the flagged corners. A radius equal to ~25% of the adjoining wall thickness is a solid default for structural parts.',
      faceIndices: [...flaggedFaces],
      metrics: {
        threshold,
        sharpestAngle: roundN(sharpestAngle, 2),
        affectedEdges: sharpCount,
      },
    };
  },
};

function faceNormal(triIdx, norm, out) {
  const o = triIdx * 9;
  out.set(norm[o + 0], norm[o + 1], norm[o + 2]).normalize();
}
function faceCentroid(triIdx, pos, out) {
  const o = triIdx * 9;
  out.set(
    (pos[o + 0] + pos[o + 3] + pos[o + 6]) / 3,
    (pos[o + 1] + pos[o + 4] + pos[o + 7]) / 3,
    (pos[o + 2] + pos[o + 5] + pos[o + 8]) / 3,
  );
}
function roundN(v, n) {
  if (!Number.isFinite(v)) return null;
  const f = Math.pow(10, n);
  return Math.round(v * f) / f;
}
