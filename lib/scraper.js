/**
 * Scraper für Fahrzeug-Anzeigen
 * --------------------------------------------------
 * Holt eine Anzeigen-Seite (mobile.de, autoscout24.de,
 * kleinanzeigen.de, deinkfzpartner.de etc.) und extrahiert
 * den lesbaren Anzeigentext. Kein Parsen einzelner Selektoren —
 * das ist zu fragil. Stattdessen: HTML holen, Boilerplate
 * entfernen, sauberen Text + Meta-Tags an Claude geben.
 *
 * Falls scraping fehlschlägt (Bot-Schutz, 403 etc.),
 * gibt der Frontend-Fallback dem Nutzer ein Copy-Paste-Feld.
 */

const USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_3) AppleWebKit/605.1.15 ' +
  '(KHTML, like Gecko) Version/17.3 Safari/605.1.15';

/**
 * Holt eine URL, gibt sauberen Anzeigentext + Meta zurück.
 * @param {string} url
 * @returns {Promise<{success: boolean, text?: string, title?: string, error?: string}>}
 */
export async function scrapeListing(url) {
  // URL validieren
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return { success: false, error: 'Ungültige URL' };
  }

  // Whitelist erlaubter Domains (gegen SSRF) — inkl. aller Subdomains
  // mobile.de nutzt z.B. suchen.mobile.de für Detailseiten,
  // autoscout24.de hat home.autoscout24.de etc.
  const allowedDomains = [
    'mobile.de',
    'autoscout24.de',
    'kleinanzeigen.de',
    'ebay-kleinanzeigen.de',
    'deinkfzpartner.de',
    'autouncle.de',
    'hood.de',
  ];
  const host = parsed.hostname.toLowerCase();
  const isAllowed = allowedDomains.some(d => host === d || host.endsWith('.' + d));
  if (!isAllowed) {
    return {
      success: false,
      error: `Domain "${parsed.hostname}" wird nicht unterstützt. Bitte Anzeigentext direkt einfügen.`,
    };
  }

  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': USER_AGENT,
        'Accept': 'text/html,application/xhtml+xml',
        'Accept-Language': 'de-DE,de;q=0.9,en;q=0.5',
      },
      // 15s Timeout
      signal: AbortSignal.timeout(15_000),
    });

    if (!res.ok) {
      return {
        success: false,
        error: `Seite hat ${res.status} zurückgegeben (möglicherweise Bot-Schutz)`,
      };
    }

    const html = await res.text();
    const cleaned = htmlToText(html);

    return {
      success: true,
      title: extractTitle(html),
      text: cleaned,
    };
  } catch (e) {
    return {
      success: false,
      error: `Scraping fehlgeschlagen: ${e.message}`,
    };
  }
}

/**
 * Zerschlägt HTML in lesbaren Text. Behält Headlines + Listen
 * und entfernt Skripte, Styles, Navigation. Kein DOM-Parser nötig
 * (läuft auch in Edge/Node ohne JSDOM).
 */
function htmlToText(html) {
  return (
    html
      // Skripte / Styles raus
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
      // HTML-Kommentare raus
      .replace(/<!--[\s\S]*?-->/g, ' ')
      // Block-Elemente in Newlines wandeln
      .replace(/<\/?(div|p|li|tr|h[1-6]|br|article|section)[^>]*>/gi, '\n')
      // Restliche Tags raus
      .replace(/<[^>]+>/g, ' ')
      // HTML-Entities decoden (basic)
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&euro;/g, '€')
      // Mehrfache Whitespaces zu single space
      .replace(/[ \t]+/g, ' ')
      // Mehrfache Newlines zu max. 2
      .replace(/\n\s*\n\s*\n+/g, '\n\n')
      .trim()
      // Auf max. 12.000 Zeichen begrenzen (Token-Sparen)
      .slice(0, 12_000)
  );
}

function extractTitle(html) {
  const m = html.match(/<title[^>]*>([^<]+)<\/title>/i);
  return m ? m[1].trim() : null;
}
