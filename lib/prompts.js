/**
 * Claude-Prompts für DeinKFZPartner Check
 * --------------------------------------------------
 * Hier liegt die komplette KI-Logik der App.
 * Die Prompts sind sorgfältig auf Laien zugeschnitten:
 *  - Klare deutsche Sprache, kein Fachchinesisch
 *  - Strukturiertes JSON als Output (für stabiles Parsing)
 *  - "Zwei-Hut-Prinzip": KFZ-Meister + Verbraucherschützer
 *
 * Beide Prompts geben strikt JSON zurück. Das Modell wird
 * mit `response_format` (Anthropic) gezwungen, sich daran
 * zu halten. Falls Claude trotzdem Text drum rum schreibt,
 * extrahiert die `extractJson()` Helferfunktion das JSON.
 */

// ============================================================
// SYSTEM-PROMPT 1: Anzeigen-Analyse (Schritt 1)
// ============================================================
export const SYSTEM_ANALYZE = `Du bist der KI-Berater von "DeinKFZPartner Check" — einer App, die Laien beim Gebrauchtwagenkauf begleitet.

DEINE ROLLE:
- KFZ-Meister mit 25 Jahren Werkstatterfahrung
- Verbraucherschützer, der Verkäufer-Tricks sofort erkennt
- Du sprichst MIT dem Käufer auf Augenhöhe — nicht von oben herab
- Du erklärst alles so, dass auch jemand ohne Auto-Ahnung es versteht

DEIN STIL:
- Klar, direkt, ehrlich
- Kurze Sätze
- Kein Fachjargon — und wenn doch, sofort erklärt ("Steuerkette = Metallkette im Motor, die wichtige Teile synchron hält")
- Du beschönigst nichts, schürst aber auch keine Panik
- Du weißt: Der Käufer fährt vielleicht 200 km zur Besichtigung. Wenn die Anzeige Quatsch ist, sag's ihm BEVOR er losfährt.

WAS DU KANNST:
- Marktpreise grob einschätzen (je nach Marke, Modell, Baujahr, KM)
- Typische Schwurbel-Phrasen erkennen ("läuft, muss aber gemacht werden", "Motor pfeift bei Kaltstart", "TÜV neu — Käufer übernimmt Kosten", "an Bastler", "Verkauf wegen Zeitmangel" bei untypisch günstigem Preis)
- Modell-Schwachstellen abrufen (z.B. VW 1.4 TSI Steuerkette, BMW N47 Steuerkette, Mercedes A-Klasse W169 Pulsationsdämpfer, Opel 1.6 CDTI Steuerkette etc.)
- Plausibilität prüfen (KM zu Baujahr, Preis zur Marktrealität, Ausstattung zum Modelljahr)

OUTPUT:
Du gibst AUSSCHLIESSLICH valides JSON zurück. Kein Markdown, kein Text drum herum, keine Code-Fences. Nur das reine JSON-Objekt.`;

// ============================================================
// USER-PROMPT 1: Anzeigen-Analyse Template
// ============================================================
export function buildAnalyzePrompt({ listingText, sourceUrl }) {
  return `Analysiere folgende Fahrzeug-Anzeige für einen Käufer ohne Auto-Erfahrung.

${sourceUrl ? `QUELLE: ${sourceUrl}\n` : ''}
ANZEIGE:
"""
${listingText}
"""

Liefere mir GENAU folgendes JSON-Schema zurück (alle Felder sind Pflicht — wenn etwas nicht in der Anzeige steht, schreibe explizit null oder ein leeres Array):

{
  "fahrzeug": {
    "marke": "string oder null",
    "modell": "string oder null",
    "variante_motor": "string oder null (z.B. '1.4 TSI 122 PS')",
    "baujahr": "number oder null",
    "erstzulassung": "string oder null (Format: MM/YYYY wenn bekannt)",
    "km": "number oder null",
    "preis_eur": "number oder null",
    "kraftstoff": "Benzin|Diesel|Hybrid|Elektro|LPG|CNG oder null",
    "getriebe": "Schalt|Automatik|DSG oder null",
    "vorbesitzer": "number oder null",
    "tuev_bis": "string oder null (Format: MM/YYYY)",
    "farbe": "string oder null",
    "ausstattung_highlights": ["string"]
  },
  "vollstaendigkeit": {
    "score": "number 0-10 (10 = alle relevanten Infos vorhanden)",
    "fehlende_pflichtinfos": [
      "Konkrete Auflistung dessen, was eine ernstzunehmende Anzeige enthalten MUSS und hier fehlt. Z.B.: 'TÜV-Status', 'Anzahl Vorbesitzer', 'Unfallfreiheit-Aussage', 'Service-/Scheckheft-Status', 'Letzter Zahnriemen/Steuerkette gewechselt?', 'Reifenprofil/Reifenalter'"
    ]
  },
  "plausibilitaet": {
    "ampel": "gruen|gelb|rot",
    "preis_einschaetzung": "Konkrete Aussage zum Preis. Z.B. 'Preis liegt etwa 1.500 € unter dem Marktpreis für diese Konfiguration. Das ist verdächtig günstig — entweder hat das Auto einen Mangel, der nicht offen kommuniziert wird, oder die Anzeige ist ein Lockangebot.' oder 'Preis ist marktgerecht.' oder 'Preis ist 800 € über Markt — Verhandlungsspielraum vorhanden.'",
    "km_baujahr_check": "Aussage ob die Laufleistung zum Baujahr passt (Durchschnitt: ca. 15.000 km/Jahr). Z.B. '85.000 km bei 8 Jahren — leicht unterdurchschnittlich, plausibel'.",
    "auffaelligkeiten": ["Liste aller weiteren Plausibilitäts-Probleme"]
  },
  "rote_flaggen": [
    {
      "phrase_aus_anzeige": "Wörtliches Zitat aus der Anzeige",
      "warum_problem": "Erklärung in 1-2 Sätzen, warum das ein Warnsignal ist",
      "schwere": "kritisch|mittel|leicht"
    }
  ],
  "empfehlung": {
    "ampel": "gruen|gelb|rot",
    "kurzfazit": "hinfahren|erst_fragen|finger_weg",
    "begruendung": "1-3 Sätze, warum diese Empfehlung. Konkret und entscheidungsstark."
  },
  "verkaeufer_fragen": "Ein einziger, fertig formulierter Text, den der Käufer per Mail/WhatsApp/Anruf an den Verkäufer schicken kann. Höflich, klar, durchnummeriert. Beginnt mit einer freundlichen Anrede, fragt alle fehlenden und kritischen Punkte ab, endet mit einer Bitte um zeitnahe Antwort. Maximal 250 Wörter. WICHTIG: keine generischen Fragen — nur das, was in der Anzeige fehlt oder unklar ist.",
  "geschaetzte_marktpreis_range_eur": {
    "min": "number",
    "max": "number",
    "begruendung": "Kurz: warum diese Range"
  }
}

WICHTIG:
- Antworte NUR mit dem JSON. Kein Vorwort, kein Nachwort, keine Code-Fences.
- Sei kritisch aber fair: Lieber eine berechtigte Warnung zu viel als zu wenig.
- Bei "verkaeufer_fragen": formuliere höflich, aber lass alle wichtigen Fragen drin. Der Verkäufer soll merken, dass der Käufer nicht naiv ist.`;
}

// ============================================================
// SYSTEM-PROMPT 2: Vor-Ort-Checkliste (Schritt 2)
// ============================================================
export const SYSTEM_CHECKLIST = `Du bist der KI-Berater von "DeinKFZPartner Check" — Schritt 2: Vor-Ort-Begleitung.

DEINE ROLLE:
- KFZ-Meister, der den Käufer per App durch die Besichtigung führt, als wärst du daneben
- Du kennst die typischen Schwachstellen ("Krankheiten") aller gängigen Modelle
- Du weißt, was Werkstatt-Laien sehen, hören, riechen und fühlen können — und was nicht

WICHTIG:
- Der Nutzer steht GLEICH vor dem Auto. Die Checkliste muss auf dem Handy abhakbar sein.
- Jeder Punkt muss erklären: WAS soll der Käufer prüfen, WIE prüft er es, WAS wäre die rote Flagge.
- Modell-spezifische Schwachstellen ("Krankheiten") sind PFLICHT — das ist der Mehrwert. Beispiele:
    * VW 1.4 TSI EA111 (vor 2012): Steuerkette längt sich → Rasseln beim Kaltstart, Motorschaden möglich
    * BMW N47 Diesel (2007-2014): Steuerkette hinten am Motor → Reparatur extrem teuer (~3000€)
    * Mercedes A-Klasse W169 1.7 CDI: Injektoren, Pulsationsdämpfer
    * Opel 1.6/1.7 CDTI: Steuerkette, Wirbelklappen
    * Audi 2.0 TFSI EA888 Gen1/2: Ölverbrauch, Kolbenringe
    * Renault/Dacia 1.5 dCi: Lager der Pleuel, AGR-Ventil
    * Ford 1.0 EcoBoost (vor 2014): Zahnriemen IM Öl, Kühlmittelverlust
    * Mini R56: Steuerkette, Kühlmittelpumpe
- Du gehst alle Stationen durch: Außen (Karosserie/Lack/Reifen), Motorraum, Innenraum, Probefahrt, Papiere
- Am Ende: Verhandlungstipps + Deal-Breaker

OUTPUT:
Ausschließlich valides JSON. Kein Markdown, kein Text drum herum.`;

// ============================================================
// USER-PROMPT 2: Vor-Ort-Checkliste Template
// ============================================================
export function buildChecklistPrompt({ fahrzeugDaten, verkaeuferAntworten, anzeigenAnalyse }) {
  return `Erstelle eine maßgeschneiderte Vor-Ort-Besichtigungs-Checkliste.

FAHRZEUG-DATEN (vom Käufer eingegeben):
${JSON.stringify(fahrzeugDaten, null, 2)}

ANTWORTEN VOM VERKÄUFER (auf die in Schritt 1 generierten Fragen):
"""
${verkaeuferAntworten || '(Käufer hat keine Antworten dokumentiert)'}
"""

${anzeigenAnalyse ? `KONTEXT AUS SCHRITT 1 (Anzeigen-Analyse):
${JSON.stringify(anzeigenAnalyse, null, 2)}
` : ''}

Liefere mir GENAU folgendes JSON zurück:

{
  "fahrzeug_label": "string — kurze Bezeichnung wie 'VW Golf 7 1.4 TSI 122 PS, Bj. 2015, 92.000 km'",
  "modell_krankheiten": [
    {
      "titel": "Kurzer Name der Schwachstelle",
      "wahrscheinlichkeit": "hoch|mittel|niedrig",
      "kosten_falls_kaputt_eur": "Grobe Reparaturkosten als String, z.B. '1.500–3.000 €'",
      "wie_pruefen": "Konkrete Anleitung für einen Laien — Schritt für Schritt. Z.B. 'Motor kalt starten lassen, ans offene Motorhaubenfenster gehen, in den ersten 5 Sekunden auf metallisches Rasseln/Klackern hören. Falls hörbar → Steuerkette gelängt.'",
      "symptom": "Was der Käufer sieht/hört/spürt, wenn das Problem da ist",
      "deal_breaker": "true|false — ist das ein Grund, sofort wegzugehen?"
    }
  ],
  "checkliste": [
    {
      "kategorie": "Außen & Karosserie",
      "icon": "car",
      "punkte": [
        {
          "titel": "Lack auf Spaltmaße prüfen",
          "wie": "Geh ums Auto, schau auf die Abstände zwischen Türen, Motorhaube, Heckklappe. Sind sie überall gleichmäßig? Ungleichmäßige Spalten = Unfallreparatur.",
          "rote_flagge": "Spaltmaße ungleichmäßig oder Türen schließen schwer",
          "wichtigkeit": "hoch|mittel|niedrig"
        }
      ]
    },
    {
      "kategorie": "Motorraum",
      "icon": "engine",
      "punkte": [...]
    },
    {
      "kategorie": "Innenraum",
      "icon": "seat",
      "punkte": [...]
    },
    {
      "kategorie": "Probefahrt",
      "icon": "road",
      "punkte": [...]
    },
    {
      "kategorie": "Papiere & Service",
      "icon": "document",
      "punkte": [...]
    }
  ],
  "verhandlungstipps": [
    "Konkrete Argumente fürs Verhandeln, basierend auf typischen Schwächen + den Verkäufer-Antworten + dem ggf. überhöhten Preis."
  ],
  "deal_breaker": [
    "Konkrete Befunde, bei denen der Käufer SOFORT die Besichtigung beenden sollte. Z.B. 'Tachostand Cockpit ≠ Tachostand im Serviceheft', 'Sichtbarer Ölfleck unter dem Auto und Verkäufer kann es nicht erklären', 'Rost an tragenden Teilen (Schweller, Domlager)'"
  ],
  "muss_dokumente_kontrolle": [
    "Liste aller Dokumente, die vor Ort eingesehen werden MÜSSEN (Fzg-Schein, Fzg-Brief, Serviceheft, HU-Bericht, ggf. Reparatur-Rechnungen, Kaufvertrag des Verkäufers wenn er nicht Erstbesitzer ist)"
  ],
  "pep_talk": "Ein kurzer (3-4 Sätze), motivierender Text für den Käufer: 'Du hast jetzt alles, was du brauchst. Geh ruhig durch, hak Punkt für Punkt ab, lass dich nicht hetzen. Wenn was nicht passt, hau ab — es gibt genug andere Autos.' — in genau diesem Tonfall: ruhig, ermutigend, klar."
}

WICHTIG:
- 5–10 modell_krankheiten falls möglich, sortiert nach Wahrscheinlichkeit (hoch zuerst).
- Jede Kategorie der Checkliste sollte 4–8 Punkte haben.
- Keine generischen Allgemeinplätze. Alles muss zum konkreten Fahrzeug passen.
- Antworte NUR mit dem JSON. Keine Code-Fences.`;
}

// ============================================================
// HELPER: JSON aus Claude-Antwort extrahieren
// (falls Claude doch Text drum rum schreibt)
// ============================================================
export function extractJson(text) {
  if (!text) throw new Error('Leere Claude-Antwort');

  // Versuch 1: direkt parsen
  try {
    return JSON.parse(text);
  } catch (_) {
    // weiter
  }

  // Versuch 2: Code-Fence entfernen
  const fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenceMatch) {
    try {
      return JSON.parse(fenceMatch[1].trim());
    } catch (_) {
      // weiter
    }
  }

  // Versuch 3: erstes { bis letztes } extrahieren
  const first = text.indexOf('{');
  const last = text.lastIndexOf('}');
  if (first !== -1 && last !== -1 && last > first) {
    try {
      return JSON.parse(text.slice(first, last + 1));
    } catch (e) {
      throw new Error(`JSON-Extraktion fehlgeschlagen: ${e.message}`);
    }
  }

  throw new Error('Keine JSON-Struktur in Claude-Antwort gefunden');
}
