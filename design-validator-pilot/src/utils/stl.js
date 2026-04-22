import * as THREE from 'three';

/**
 * STL parser supporting both binary and ASCII variants.
 *
 * Runs in either the main thread (for the viewer) or in the analysis worker
 * (so the heavy parse doesn't block the UI). Returns a non-indexed
 * BufferGeometry with position + normal attributes.
 *
 * IMPORTANT: This parser is deterministic — the nth triangle in the output
 * geometry is always the nth triangle the analyzers see. That invariant is
 * what lets faceIndices returned by analyzers map correctly to the rendered
 * mesh in the viewer.
 */

export function parseStl(arrayBuffer) {
  const view = new DataView(arrayBuffer);
  return detectBinary(view, arrayBuffer.byteLength)
    ? parseBinary(view)
    : parseAscii(new TextDecoder().decode(arrayBuffer));
}

function detectBinary(view, size) {
  if (size < 84) return false;
  const triCount = view.getUint32(80, true);
  // Each binary STL triangle is 50 bytes (12 floats + 2-byte attribute).
  return size === 84 + triCount * 50;
}

function parseBinary(view) {
  const triCount = view.getUint32(80, true);
  const positions = new Float32Array(triCount * 9);
  const normals = new Float32Array(triCount * 9);

  let offset = 84;
  for (let i = 0; i < triCount; i++) {
    const nx = view.getFloat32(offset, true);
    const ny = view.getFloat32(offset + 4, true);
    const nz = view.getFloat32(offset + 8, true);

    for (let v = 0; v < 3; v++) {
      const base = offset + 12 + v * 12;
      const idx = i * 9 + v * 3;
      positions[idx + 0] = view.getFloat32(base + 0, true);
      positions[idx + 1] = view.getFloat32(base + 4, true);
      positions[idx + 2] = view.getFloat32(base + 8, true);
      normals[idx + 0] = nx;
      normals[idx + 1] = ny;
      normals[idx + 2] = nz;
    }
    offset += 50;
  }

  return buildGeometry(positions, normals);
}

function parseAscii(text) {
  const positions = [];
  const normals = [];
  const facetRe =
    /facet\s+normal\s+([-\d.eE+]+)\s+([-\d.eE+]+)\s+([-\d.eE+]+)\s+outer\s+loop\s+([\s\S]*?)endloop\s+endfacet/g;
  const vertexRe = /vertex\s+([-\d.eE+]+)\s+([-\d.eE+]+)\s+([-\d.eE+]+)/g;

  let m;
  while ((m = facetRe.exec(text)) !== null) {
    const nx = parseFloat(m[1]);
    const ny = parseFloat(m[2]);
    const nz = parseFloat(m[3]);
    const inner = m[4];

    let v;
    let count = 0;
    while ((v = vertexRe.exec(inner)) !== null && count < 3) {
      positions.push(parseFloat(v[1]), parseFloat(v[2]), parseFloat(v[3]));
      normals.push(nx, ny, nz);
      count++;
    }
    vertexRe.lastIndex = 0;
  }

  return buildGeometry(new Float32Array(positions), new Float32Array(normals));
}

function buildGeometry(positions, normals) {
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geom.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geom.computeBoundingBox();
  geom.computeBoundingSphere();
  return geom;
}

/**
 * Compute basic stats for a loaded geometry: triangle count, signed volume
 * (Gauss divergence on triangle soup), surface area, and bounding box.
 */
export function computeMeshStats(geometry) {
  const pos = geometry.attributes.position.array;
  const triCount = pos.length / 9;

  let area = 0;
  let volume = 0;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();
  const cross = new THREE.Vector3();
  const bxc = new THREE.Vector3();

  for (let i = 0; i < triCount; i++) {
    const o = i * 9;
    a.set(pos[o + 0], pos[o + 1], pos[o + 2]);
    b.set(pos[o + 3], pos[o + 4], pos[o + 5]);
    c.set(pos[o + 6], pos[o + 7], pos[o + 8]);
    ab.subVectors(b, a);
    ac.subVectors(c, a);
    cross.crossVectors(ab, ac);
    area += 0.5 * cross.length();
    bxc.crossVectors(b, c);
    volume += a.dot(bxc) / 6;
  }

  const bb = geometry.boundingBox;
  return {
    triangles: triCount,
    surfaceArea: area,
    volume: Math.abs(volume),
    boundingBox: {
      min: [bb.min.x, bb.min.y, bb.min.z],
      max: [bb.max.x, bb.max.y, bb.max.z],
      size: [bb.max.x - bb.min.x, bb.max.y - bb.min.y, bb.max.z - bb.min.z],
    },
  };
}
