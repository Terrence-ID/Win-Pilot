import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * useAnalysis — runs a file through the analysis worker.
 *
 * The worker is instantiated lazily on first run, then reused across
 * subsequent runs. We terminate it on unmount to free the thread.
 *
 * Returns:
 *   result     - analysis JSON (or null)
 *   loading    - is a run in progress?
 *   progress   - { stage: string, pct: 0..1 } | null
 *   error      - string | null
 *   run(file, options)
 *   reset()
 */
export function useAnalysis() {
  const workerRef = useRef(null);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    return () => {
      if (workerRef.current) workerRef.current.terminate();
    };
  }, []);

  const ensureWorker = () => {
    if (!workerRef.current) {
      // Vite handles the `new URL(..., import.meta.url)` pattern specially so
      // the worker is bundled as a separate chunk and loaded as an ES module.
      workerRef.current = new Worker(
        new URL('../worker/analyzeWorker.js', import.meta.url),
        { type: 'module' },
      );
    }
    return workerRef.current;
  };

  const run = useCallback(async (file, options) => {
    setLoading(true);
    setError(null);
    setResult(null);
    setProgress({ stage: 'Reading file…', pct: 0 });

    try {
      const buffer = await file.arrayBuffer();
      const worker = ensureWorker();

      return await new Promise((resolve, reject) => {
        const onMessage = (e) => {
          const msg = e.data;
          if (msg.type === 'progress') {
            setProgress({ stage: msg.stage, pct: msg.pct });
          } else if (msg.type === 'result') {
            worker.removeEventListener('message', onMessage);
            setResult(msg.result);
            setProgress(null);
            setLoading(false);
            resolve(msg.result);
          } else if (msg.type === 'error') {
            worker.removeEventListener('message', onMessage);
            setError(msg.message);
            setProgress(null);
            setLoading(false);
            reject(new Error(msg.message));
          }
        };
        worker.addEventListener('message', onMessage);

        // Transfer the file buffer ownership into the worker.
        worker.postMessage({ type: 'analyze', file: buffer, options }, [buffer]);
      });
    } catch (err) {
      setError(err.message || 'Analysis failed.');
      setProgress(null);
      setLoading(false);
      throw err;
    }
  }, []);

  const reset = useCallback(() => {
    setResult(null);
    setError(null);
    setProgress(null);
  }, []);

  return { result, loading, progress, error, run, reset };
}
