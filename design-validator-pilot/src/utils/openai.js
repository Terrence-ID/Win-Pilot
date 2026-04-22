/**
 * Browser-side OpenAI helper.
 *
 * The key is pasted by the user into a settings panel and stored in
 * sessionStorage — it never leaves the machine except to go directly to
 * api.openai.com. For production use you'd route this through your own
 * backend proxy, but for a pilot that runs entirely client-side this
 * keeps the architecture honest: no server involved.
 *
 * Calls `chat/completions` with gpt-4o-mini by default. Failures per
 * issue are swallowed so one bad call doesn't blank the whole report.
 */

const KEY_STORAGE = 'dv.openai_key';
const MODEL_STORAGE = 'dv.openai_model';

export function getStoredKey() {
  try { return sessionStorage.getItem(KEY_STORAGE) || ''; } catch { return ''; }
}

export function setStoredKey(key) {
  try {
    if (key) sessionStorage.setItem(KEY_STORAGE, key);
    else sessionStorage.removeItem(KEY_STORAGE);
  } catch { /* storage disabled */ }
}

export function getStoredModel() {
  try { return sessionStorage.getItem(MODEL_STORAGE) || 'gpt-4o-mini'; } catch { return 'gpt-4o-mini'; }
}

export function setStoredModel(model) {
  try {
    if (model) sessionStorage.setItem(MODEL_STORAGE, model);
    else sessionStorage.removeItem(MODEL_STORAGE);
  } catch { /* storage disabled */ }
}

/**
 * Generate a plain-English explanation for a single issue.
 * Returns a string or null on failure.
 */
export async function explainIssue(issue, meshStats, { apiKey, model, signal }) {
  if (!apiKey) return null;

  const systemPrompt =
    'You are a design-for-manufacturing reviewer advising a mechanical engineer. ' +
    'You write concise, professional feedback — no emoji, no marketing language. ' +
    'Two short paragraphs maximum. First paragraph: why this matters for this specific part. ' +
    'Second paragraph: the concrete next action to take in CAD.';

  const userPrompt = [
    `Rule: ${issue.ruleName || issue.ruleId}`,
    `Severity: ${issue.severity}`,
    `Finding: ${issue.title}`,
    `Details: ${issue.description}`,
    `Standard advice: ${issue.suggestion}`,
    `Part stats: ${meshStats.triangles} triangles, bounding-box ${JSON.stringify(meshStats.boundingBox.size)}, volume ${meshStats.volume?.toFixed(2) ?? '?'}.`,
    `Metrics: ${JSON.stringify(issue.metrics)}`,
    '',
    'Rewrite this as advice to the designer.',
  ].join('\n');

  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    signal,
    body: JSON.stringify({
      model: model || 'gpt-4o-mini',
      max_tokens: 260,
      temperature: 0.4,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    }),
  });

  if (!res.ok) {
    const txt = await res.text().catch(() => '');
    throw new Error(`OpenAI ${res.status}: ${txt.slice(0, 200)}`);
  }
  const data = await res.json();
  return data.choices?.[0]?.message?.content?.trim() || null;
}

/**
 * Enrich every issue in a result object with an AI explanation. Mutates in
 * place. Iterates sequentially so rate limits on smaller tiers don't fire.
 */
export async function enrichIssues(result, { apiKey, model, signal, onProgress }) {
  if (!apiKey) return;
  for (let i = 0; i < result.issues.length; i++) {
    const issue = result.issues[i];
    try {
      issue.aiExplanation = await explainIssue(issue, result.meshStats, {
        apiKey,
        model,
        signal,
      });
    } catch (err) {
      issue.aiExplanationError = err.message;
    }
    onProgress?.(i + 1, result.issues.length);
  }
}
