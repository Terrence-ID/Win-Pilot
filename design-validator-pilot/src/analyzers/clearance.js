/**
 * Clearance / Interference analyzer.
 *
 * In the pilot (STL-only), every file is a single solid, so there are no
 * inter-part pairs to check. Rather than silently disabling the rule, we
 * return a pass with an explanation so users know why nothing ran.
 *
 * Full implementation exists in the server-side build of Design Validator
 * where STEP files carry assembly structure. See
 * `backend/src/analyzers/clearance.js` in the main repo.
 */
export default {
  id: 'clearance',
  name: 'Assembly Clearance',
  description:
    'Detects pairs of parts that overlap or sit closer than the configured minimum clearance. Requires an assembly (STEP).',
  defaultOptions: { minClearance: 0.2 },

  analyze(_geometry, _stats, options) {
    return {
      passed: true,
      severity: 'none',
      title: 'Clearance check skipped',
      description:
        'STL files contain a single solid. Clearance/interference checks require a multi-part assembly, which is available in the STEP-enabled build.',
      impact: null,
      suggestion:
        'Export your assembly as STEP and run it through the full Design Validator to check part-to-part clearance.',
      faceIndices: [],
      metrics: {
        minClearance: options.minClearance ?? this.defaultOptions.minClearance,
        skipped: true,
      },
    };
  },
};
