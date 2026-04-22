import * as THREE from 'three';
import { MeshBVH, acceleratedRaycast } from 'three-mesh-bvh';
import { parseStl, computeMeshStats } from '../utils/stl.js';
import { analyzers } from '../analyzers/index.js';

// Install BVH-accelerated raycast on Mesh prototype — done once, inside the
// worker only. Keeping the side-effect here (rather than at the top of each
// analyzer file) means the main thread never accidentally patches the three.js
// prototype and the bundler can tree-shake more aggressively on the main side.
THREE.Mesh.prototype.raycast = acceleratedRaycast;

/**
 * Analysis worker.
 *
 * Message protocol:
 *   in:  { type: 'analyze', file: ArrayBuffer, options: {...} }
 *   out: { type: 'progress', stage: string, pct: 0..1 }
 *        { type: 'result', result: {...} }
 *        { type: 'error', message: string }
 *
 * Running this off the main thread keeps the UI responsive while a 12K-tri
 * mesh goes through 7 analyzers — a few hundred ms to a few seconds
 * depending on the part. The worker ships the final geometry back to the
 * main thread as Float32Array buffers (transferable) so the viewer can
 * render exactly what was analyzed.
 */

const SEVERITY_PENALTY = { high: 22, medium: 10, low: 4, none: 0 };

self.onmessage = async (e) => {
  const msg = e.data;
  if (msg.type !== 'analyze') return;

  try {
    post({ type: 'progress', stage: 'Parsing STL…', pct: 0.05 });

    const geometry = parseStl(msg.file);
    if (!geometry.attributes.position || geometry.attributes.position.count === 0) {
      throw new Error('Parsed geometry is empty. The STL may be corrupt.');
    }

    post({ type: 'progress', stage: 'Building BVH…', pct: 0.15 });
    // Build BVH once — shared by all ray-cast-based analyzers.
    geometry.boundsTree = new MeshBVH(geometry);

    post({ type: 'progress', stage: 'Computing mesh stats…', pct: 0.2 });
    const stats = computeMeshStats(geometry);

    const options = { ...msg.options };
    const issues = [];
    const passedRules = [];
    const severityCounts = { high: 0, medium: 0, low: 0 };

    // Progress budget: 75% spread across analyzers.
    const analyzerBudget = 0.75 / analyzers.length;

    for (let i = 0; i < analyzers.length; i++) {
      const a = analyzers[i];
      post({
        type: 'progress',
        stage: `${a.name}…`,
        pct: 0.2 + analyzerBudget * i,
      });

      try {
        const r = a.analyze(geometry, stats, options);
        if (r.passed) {
          passedRules.push({ id: a.id, name: a.name, title: r.title, description: r.description });
        } else {
          const idx = issues.filter((it) => it.ruleId === a.id).length;
          issues.push({
            id: `${a.id}-${idx}`,
            ruleId: a.id,
            ruleName: a.name,
            severity: r.severity,
            title: r.title,
            description: r.description,
            impact: r.impact,
            suggestion: r.suggestion,
            faceIndices: r.faceIndices || [],
            metrics: r.metrics || {},
          });
          if (severityCounts[r.severity] !== undefined) {
            severityCounts[r.severity] += 1;
          }
        }
      } catch (err) {
        // One analyzer failing shouldn't sink the whole run.
        issues.push({
          id: `${a.id}-error`,
          ruleId: a.id,
          ruleName: a.name,
          severity: 'low',
          title: `${a.name} could not complete`,
          description: err.message || 'Unknown analyzer error.',
          impact: 'This rule was skipped.',
          suggestion: 'Try again; if it persists, the mesh may be non-manifold.',
          faceIndices: [],
          metrics: {},
        });
      }
    }

    // Compute score.
    let score = 100;
    for (const issue of issues) score -= SEVERITY_PENALTY[issue.severity] ?? 0;
    score = Math.max(0, Math.min(100, Math.round(score)));

    post({ type: 'progress', stage: 'Done', pct: 1 });

    // Ship geometry back to main thread as raw arrays (transferable).
    const positions = geometry.attributes.position.array;
    const normals = geometry.attributes.normal.array;
    // Copy to fresh buffers so we can transfer ownership cleanly.
    const posCopy = new Float32Array(positions);
    const normCopy = new Float32Array(normals);

    const result = {
      score,
      summary: {
        totalRules: analyzers.length,
        passedRules: passedRules.length,
        failedRules: issues.length,
        bySeverity: severityCounts,
      },
      meshStats: {
        triangles: stats.triangles,
        surfaceArea: round(stats.surfaceArea, 3),
        volume: round(stats.volume, 3),
        boundingBox: stats.boundingBox,
      },
      geometry: {
        positions: posCopy,
        normals: normCopy,
      },
      issues,
      passedRules,
    };

    self.postMessage({ type: 'result', result }, [posCopy.buffer, normCopy.buffer]);
  } catch (err) {
    post({ type: 'error', message: err.message || String(err) });
  }
};

function post(msg) {
  self.postMessage(msg);
}

function round(v, n) {
  if (!Number.isFinite(v)) return null;
  const f = Math.pow(10, n);
  return Math.round(v * f) / f;
}
