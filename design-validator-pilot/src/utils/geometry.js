import * as THREE from 'three';

/**
 * Build a BufferGeometry from the worker's Float32Array payload. We center
 * and uniform-scale the part so the viewer has consistent framing regardless
 * of whether the STL is in mm, cm, or m.
 *
 * Returns { geometry, radius } — radius is useful for camera auto-framing.
 */
export function buildViewerGeometry({ positions, normals }) {
  const pos = new Float32Array(positions);
  const nrm = new Float32Array(normals);

  // Global bounding box for centering.
  const box = new THREE.Box3();
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.length; i += 3) {
    v.set(pos[i], pos[i + 1], pos[i + 2]);
    box.expandByPoint(v);
  }
  const center = new THREE.Vector3();
  box.getCenter(center);
  const size = new THREE.Vector3();
  box.getSize(size);
  const maxDim = Math.max(size.x, size.y, size.z) || 1;
  const scale = 4 / maxDim;

  for (let i = 0; i < pos.length; i += 3) {
    pos[i + 0] = (pos[i + 0] - center.x) * scale;
    pos[i + 1] = (pos[i + 1] - center.y) * scale;
    pos[i + 2] = (pos[i + 2] - center.z) * scale;
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geom.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  geom.computeBoundingBox();
  geom.computeBoundingSphere();

  return { geometry: geom, radius: (maxDim * scale) / 2 };
}

/**
 * Apply per-face colors to a geometry. `faceColorMap` is Map<faceIndex, hex>.
 * Unlisted faces get `baseColor`. The triangle ordering is preserved from the
 * STL parse, so faceIndices returned by analyzers map correctly.
 */
export function applyFaceHighlights(geometry, faceColorMap, baseColor) {
  const triCount = geometry.attributes.position.count / 3;
  const colors = new Float32Array(triCount * 9);
  const base = new THREE.Color(baseColor);

  for (let i = 0; i < triCount; i++) {
    for (let v = 0; v < 3; v++) {
      const idx = i * 9 + v * 3;
      colors[idx + 0] = base.r;
      colors[idx + 1] = base.g;
      colors[idx + 2] = base.b;
    }
  }

  for (const [faceIdx, hex] of faceColorMap.entries()) {
    if (faceIdx < 0 || faceIdx >= triCount) continue;
    const col = new THREE.Color(hex);
    for (let v = 0; v < 3; v++) {
      const idx = faceIdx * 9 + v * 3;
      colors[idx + 0] = col.r;
      colors[idx + 1] = col.g;
      colors[idx + 2] = col.b;
    }
  }

  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.attributes.color.needsUpdate = true;
}
