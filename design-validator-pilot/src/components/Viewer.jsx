import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, GizmoHelper, GizmoViewcube, Grid } from '@react-three/drei';
import * as THREE from 'three';
import { buildViewerGeometry, applyFaceHighlights } from '../utils/geometry.js';
import { severityAccentColor } from '../utils/severity.js';

/**
 * 3D viewer.
 *
 * Consumes `geometryPayload` (from the analysis result's `geometry` field)
 * and the current `issues` list. Builds a BufferGeometry once, then keeps
 * re-colouring it as the issue list or focus selection changes.
 */
export default function Viewer({ geometryPayload, issues, focusedIssueId, empty }) {
  const [built, setBuilt] = useState(null);

  useEffect(() => {
    if (!geometryPayload) {
      setBuilt(null);
      return;
    }
    try {
      setBuilt(buildViewerGeometry(geometryPayload));
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error('Viewer failed to build geometry', err);
      setBuilt(null);
    }
  }, [geometryPayload]);

  // Re-apply highlights whenever issues or focus change.
  useEffect(() => {
    if (!built) return;
    const base = '#1a5236'; // forest-600

    const activeIssues = focusedIssueId
      ? issues.filter((i) => i.id === focusedIssueId)
      : [...issues].sort((a, b) => rank(a.severity) - rank(b.severity));

    const faceMap = new Map();
    for (const issue of activeIssues) {
      const color = severityAccentColor(issue.severity);
      for (const f of issue.faceIndices || []) faceMap.set(f, color);
    }
    applyFaceHighlights(built.geometry, faceMap, base);
  }, [built, issues, focusedIssueId]);

  const hasIssues = issues && issues.length > 0;

  return (
    <div className="relative h-full w-full overflow-hidden rounded-lg border border-forest-700/50 bg-forest-950/50">
      {!built ? (
        empty ? <EmptyViewer /> : <LoadingViewer />
      ) : (
        <Canvas
          shadows
          dpr={[1, 2]}
          camera={{ position: [6, 4.5, 6], fov: 45 }}
          gl={{ antialias: true, alpha: true }}
          style={{ background: 'transparent' }}
        >
          <Scene built={built} />
        </Canvas>
      )}
      {hasIssues && <Legend issues={issues} />}
    </div>
  );
}

function rank(s) {
  return { high: 3, medium: 2, low: 1, none: 0 }[s] ?? 0;
}

function Scene({ built }) {
  const meshRef = useRef();
  const { camera } = useThree();

  useEffect(() => {
    const r = built.radius || 2;
    const dist = Math.max(5, r * 2.6);
    camera.position.set(dist * 0.8, dist * 0.6, dist * 0.8);
    camera.near = r / 200;
    camera.far = r * 200;
    camera.updateProjectionMatrix();
  }, [built, camera]);

  useFrame((_, delta) => {
    if (meshRef.current && !meshRef.current.userData.userInteracted) {
      meshRef.current.rotation.y += delta * 0.05;
    }
  });

  const groundY = -(built.radius || 1) - 0.1;

  return (
    <>
      <color attach="background" args={['#05120d']} />
      <fog attach="fog" args={['#05120d', (built.radius || 2) * 6, (built.radius || 2) * 20]} />

      <ambientLight intensity={0.35} />
      <directionalLight
        position={[5, 8, 5]}
        intensity={1.1}
        color="#f7edc2"
        castShadow
        shadow-mapSize={[1024, 1024]}
      />
      <directionalLight position={[-6, 4, -4]} intensity={0.4} color="#256b47" />
      <pointLight position={[0, -4, 0]} intensity={0.2} color="#d4ae37" />

      <mesh
        ref={meshRef}
        geometry={built.geometry}
        castShadow
        receiveShadow
        onPointerDown={() => {
          if (meshRef.current) meshRef.current.userData.userInteracted = true;
        }}
      >
        <meshStandardMaterial
          vertexColors
          metalness={0.25}
          roughness={0.55}
          flatShading
          side={THREE.DoubleSide}
        />
      </mesh>

      <Grid
        args={[40, 40]}
        position={[0, groundY, 0]}
        cellColor="#123d29"
        sectionColor="#b8932a"
        cellThickness={0.5}
        sectionThickness={0.8}
        fadeDistance={(built.radius || 4) * 8}
        fadeStrength={1}
        infiniteGrid
      />

      <OrbitControls
        makeDefault
        enableDamping
        dampingFactor={0.08}
        minDistance={(built.radius || 1) * 0.5}
        maxDistance={(built.radius || 1) * 20}
      />

      <GizmoHelper alignment="bottom-right" margin={[70, 70]}>
        <GizmoViewcube
          color="#0d2c1e"
          opacity={0.95}
          strokeColor="#d4ae37"
          textColor="#f5f2e8"
        />
      </GizmoHelper>
    </>
  );
}

function EmptyViewer() {
  return (
    <div className="flex h-full items-center justify-center">
      <div className="text-center">
        <div className="relative mx-auto mb-4 h-20 w-20">
          <div className="absolute inset-0 rotate-45 border border-gold-400/40" />
          <div className="absolute inset-2 -rotate-12 border border-forest-600" />
          <div className="absolute inset-0 flex items-center justify-center font-display text-2xl italic text-gold-300/80">
            3D
          </div>
        </div>
        <div className="label-caps text-gold-400/80">Viewer ready</div>
        <div className="mt-2 text-sm text-ink-200">Upload an STL to begin.</div>
      </div>
    </div>
  );
}

function LoadingViewer() {
  return (
    <div className="flex h-full items-center justify-center">
      <div className="text-center">
        <div className="shimmer mx-auto mb-3 h-16 w-16 rounded-md bg-forest-800/50" />
        <div className="label-caps text-gold-300/80">Processing geometry…</div>
      </div>
    </div>
  );
}

function Legend({ issues }) {
  const severities = new Set(issues.map((i) => i.severity));
  const items = [
    { s: 'high', label: 'Critical' },
    { s: 'medium', label: 'Warning' },
    { s: 'low', label: 'Minor' },
  ].filter((it) => severities.has(it.s));
  if (items.length === 0) return null;

  return (
    <div className="pointer-events-none absolute left-4 top-4 rounded-md border border-forest-700/60 bg-forest-950/70 px-3 py-2 backdrop-blur-sm">
      <div className="label-caps mb-1 text-gold-300/80">Highlights</div>
      <div className="space-y-1">
        {items.map((it) => (
          <div key={it.s} className="flex items-center gap-2 text-xs text-ink-100">
            <span
              className="h-2.5 w-2.5 rounded-sm"
              style={{ backgroundColor: severityAccentColor(it.s) }}
            />
            {it.label}
          </div>
        ))}
      </div>
    </div>
  );
}
