import wallThickness from './wallThickness.js';
import draftAngle from './draftAngle.js';
import overhang from './overhang.js';
import sharpCorners from './sharpCorners.js';
import holeDepth from './holeDepth.js';
import undercut from './undercut.js';
import clearance from './clearance.js';

/**
 * All active analyzers. Adding a new rule is a drop-in file + one line here.
 */
export const analyzers = [
  wallThickness,
  draftAngle,
  overhang,
  sharpCorners,
  holeDepth,
  undercut,
  clearance,
];
