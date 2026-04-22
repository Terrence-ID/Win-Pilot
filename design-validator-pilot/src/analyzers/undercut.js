import * as THREE from 'three';

/**
 * Undercut analyzer.
 *
 * An undercut is a feature that prevents a mold (or tool) from releasing
 * along a given parting direction. Test: for every downward-facing triangle,
 * cast a ray upward along +Z. If the ray hits other geometry before exiting
 * the bounding box, that face is shadowed — undercut for a +Z pull.
 *
 * Relies on THREE.Mesh.prototype.raycast being patched with acceleratedRaycast
 * — done once in analyzeWorker.js.
 */

const SAMPLE_LIMIT = 2000;

export default {
  id: 'undercut',
  name: 'Undercuts',
  description:
    'Finds features that would trap a mold on retraction along the pull axis (+Z by default).',
  defaultOptions: {},

  analyze(geometry, stats, _options) {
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
    const up = new THREE.Vector3(0, 0, 1);

    const undercutFaces = [];
    let samplesTaken = 0;

    const centroid = new THREE.Vector3();
    const n = new THREE.Vector3();
    const origin = new THREE.Vector3();

    for (let i = 0; i < triCount; i += step) {
      const o = i * 9;
      n.set(norm[o], norm[o + 1], norm[o + 2]);
      const len = n.length();
      if (len < 1e-9) continue;
      n.divideScalar(len);

      // Only downward-facing faces can be undercut.
      if (n.z > -0.1) continue;

      centroid.set(
        (pos[o + 0] + pos[o + 3] + pos[o + 6]) / 3,
        (pos[o + 1] + pos[o + 4] + pos[o + 7]) / 3,
        (pos[o + 2] + pos[o + 5] + pos[o + 8]) / 3,
      );

      origin.copy(centroid).addScaledVector(up, eps);
      raycaster.set(origin, up);
      const hits = raycaster.intersectObject(mesh, false);
      samplesTaken++;
      if (hits.length > 0) undercutFaces.push(i);
    }

    if (undercutFaces.length === 0) {
      return {
        passed: true,
        severity: 'none',
        title: 'No undercuts detected',
        description: `Checked ${samplesTaken} downward-facing surfaces along the +Z pull axis.`,
        impact: null,
        suggestion: null,
        faceIndices: [],
        metrics: { samples: samplesTaken, pullAxis: '+Z' },
      };
    }

    const ratio = undercutFaces.length / Math.max(1, samplesTaken);
    const severity = ratio > 0.3 ? 'high' : ratio > 0.1 ? 'medium' : 'low';

    return {
      passed: false,
      severity,
      title: `${undercutFaces.length} undercut face${undercutFaces.length > 1 ? 's' : ''}`,
      description: `${undercutFaces.length} of ${samplesTaken} downward-facing surfaces are shadowed by geometry above and cannot be released along +Z.`,
      impact:
        'Undercuts trap the part in the mold. They require side-action cores, collapsible cores, or a secondary machining operation — all of which raise tooling cost and cycle time.',
      suggestion:
        'Eliminate the undercut by reshaping the feature, or reorient the part so the parting plane aligns differently. If unavoidable, plan for a side-action core and flag it explicitly for tooling.',
      faceIndices: undercutFaces,
      metrics: {
        samples: samplesTaken,
        affectedFaces: undercutFaces.length,
        pullAxis: '+Z',
      },
    };
  },
};
