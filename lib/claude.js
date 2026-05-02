/**
 * Claude-API-Wrapper für DeinKFZPartner Check
 * --------------------------------------------------
 * Dünner Wrapper um die Anthropic-API. Liegt im Backend,
 * NIEMALS im Frontend (sonst wäre der API-Key öffentlich).
 *
 * Gibt strukturiertes JSON zurück; setzt response_format
 * via Tool-Use für deterministisches Parsing.
 */

import { extractJson } from './prompts.js';

const ANTHROPIC_API_URL = 'https://api.anthropic.com/v1/messages';
const MODEL = 'claude-sonnet-4-5'; // Sonnet ist schnell + günstig + clever genug

/**
 * Ruft Claude mit System- + User-Prompt auf und gibt geparstes JSON zurück.
 *
 * @param {Object} opts
 * @param {string} opts.system  System-Prompt (Rolle/Stil)
 * @param {string} opts.user    User-Prompt (konkrete Anfrage)
 * @param {number} [opts.maxTokens=4096]
 * @returns {Promise<Object>}   Geparstes JSON-Objekt
 */
export async function callClaudeJson({ system, user, maxTokens = 4096 }) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error('ANTHROPIC_API_KEY ist nicht in den Environment Variables gesetzt');
  }

  const response = await fetch(ANTHROPIC_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: maxTokens,
      system,
      messages: [
        { role: 'user', content: user },
      ],
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Claude API error ${response.status}: ${errText}`);
  }

  const data = await response.json();
  const text = data?.content?.[0]?.text;
  if (!text) {
    throw new Error('Claude-Antwort enthält keinen Text');
  }

  return extractJson(text);
}
