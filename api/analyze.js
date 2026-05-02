/**
 * POST /api/analyze
 * --------------------------------------------------
 * Schritt 1 der App: Anzeige analysieren.
 *
 * Body:
 *   { url?: string, text?: string }
 *   Mindestens eines von beiden muss gesetzt sein.
 *   Wenn url → Scraper holt den Inhalt.
 *   Wenn text → wird direkt verwendet (Copy-Paste-Fallback).
 *
 * Response:
 *   { ok: true, analyse: <ClaudeJSON>, source: 'scraped'|'pasted', sourceUrl?: string }
 *   { ok: false, error: string, fallback?: 'paste' }
 */

import { callClaudeJson } from '../lib/claude.js';
import { SYSTEM_ANALYZE, buildAnalyzePrompt } from '../lib/prompts.js';
import { scrapeListing } from '../lib/scraper.js';

export default async function handler(req, res) {
  // CORS (für PWA-Frontend auf eigener Domain anpassen)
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
    const { url, text } = req.body || {};
    if (!url && !text) {
      res.status(400).json({ ok: false, error: 'Bitte URL oder Anzeigentext übergeben.' });
      return;
    }

    let listingText = text?.trim();
    let source = 'pasted';
    let sourceUrl = undefined;

    // Wenn URL gegeben, versuche zu scrapen
    if (url && !listingText) {
      const scraped = await scrapeListing(url);
      if (!scraped.success) {
        // Frontend kann auf Copy-Paste umschalten
        res.status(200).json({
          ok: false,
          error: scraped.error,
          fallback: 'paste',
        });
        return;
      }
      listingText = scraped.text;
      source = 'scraped';
      sourceUrl = url;
    }

    // Sicherheits-Limit
    if (!listingText || listingText.length < 30) {
      res.status(400).json({
        ok: false,
        error: 'Anzeigentext ist zu kurz (mindestens 30 Zeichen).',
      });
      return;
    }

    // Claude rufen
    const analyse = await callClaudeJson({
      system: SYSTEM_ANALYZE,
      user: buildAnalyzePrompt({ listingText, sourceUrl }),
      maxTokens: 4096,
    });

    res.status(200).json({
      ok: true,
      analyse,
      source,
      sourceUrl,
    });
  } catch (e) {
    console.error('[analyze] error:', e);
    res.status(500).json({ ok: false, error: e.message || 'Unbekannter Serverfehler' });
  }
}
