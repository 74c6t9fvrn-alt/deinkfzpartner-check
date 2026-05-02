/**
 * POST /api/checklist
 * --------------------------------------------------
 * Schritt 2 der App: Vor-Ort-Besichtigungs-Checkliste.
 *
 * Body:
 *   {
 *     fahrzeugDaten: { ... vollständige Felder ... },
 *     verkaeuferAntworten?: string,
 *     anzeigenAnalyse?: <Schritt-1-JSON>
 *   }
 *
 * Response:
 *   { ok: true, checkliste: <ClaudeJSON> }
 *   { ok: false, error: string }
 */

import { callClaudeJson } from '../lib/claude.js';
import { SYSTEM_CHECKLIST, buildChecklistPrompt } from '../lib/prompts.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, error: 'Method not allowed' });
    return;
  }

  try {
    const { fahrzeugDaten, verkaeuferAntworten, anzeigenAnalyse } = req.body || {};

    if (!fahrzeugDaten || !fahrzeugDaten.marke || !fahrzeugDaten.modell) {
      res.status(400).json({
        ok: false,
        error: 'Mindestens Marke + Modell müssen ausgefüllt sein.',
      });
      return;
    }

    const checkliste = await callClaudeJson({
      system: SYSTEM_CHECKLIST,
      user: buildChecklistPrompt({ fahrzeugDaten, verkaeuferAntworten, anzeigenAnalyse }),
      maxTokens: 6144, // Checkliste ist länger
    });

    res.status(200).json({ ok: true, checkliste });
  } catch (e) {
    console.error('[checklist] error:', e);
    res.status(500).json({ ok: false, error: e.message || 'Unbekannter Serverfehler' });
  }
}
