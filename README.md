# DeinKFZPartner Check

> **Dein Auto. Dein Check. DeinKFZPartner.**
>
> Begleit-App zur Hauptmarke deinkfzpartner.de. Hilft Laien beim Gebrauchtwagenkauf — von der Anzeigen-Analyse bis zur Vor-Ort-Begleitung. Powered by Claude.

---

## Was die App macht

**Schritt 1 — Anzeigen-Analyse (vor der Fahrt zum Verkäufer)**
Nutzer fügt einen Anzeigen-Link (mobile.de, autoscout24.de, kleinanzeigen.de …) oder den Anzeigentext ein. Die App liefert in ~20 Sekunden:

- Vollständigkeits-Score (was fehlt in der Anzeige?)
- Plausibilitäts-Check (Preis, KM/Baujahr, Marktrealität)
- Rote Flaggen aus der Beschreibung (typische Verkäufer-Schwurbel-Phrasen)
- Empfehlung mit Ampel: hinfahren / erst fragen / Finger weg
- **Fertig formulierter Fragentext** an den Verkäufer — ein Klick zum Kopieren

**Schritt 2 — Vor-Ort-Checkliste (beim Verkäufer)**
Der Käufer trägt die kompletten Fahrzeugdaten ein und ggf. die Antworten des Verkäufers. Die App generiert eine **modellspezifische** Checkliste:

- Typische "Krankheiten" exakt dieses Modells (z.B. „VW 1.4 TSI EA111 — Steuerkette längt sich")
- Schritt-für-Schritt-Anleitung: was prüfen, wie prüfen, was wäre die rote Flagge
- Akkordeon-Liste, abhakbar auf dem Handy
- Verhandlungstipps + Deal-Breaker + Doku-Pflicht-Checks

---

## Architektur

```
deinkfzpartner-app/
├── public/                  ← Frontend (PWA, statisch)
│   ├── index.html           ← komplette App in einem File
│   ├── manifest.json        ← PWA-Manifest (Homescreen-Install)
│   ├── sw.js                ← Service Worker (Offline-Shell)
│   ├── icon-192.png         ← App-Icon (klein)
│   └── icon-512.png         ← App-Icon (groß)
├── api/                     ← Backend (Vercel Serverless)
│   ├── analyze.js           ← POST /api/analyze
│   └── checklist.js         ← POST /api/checklist
├── lib/                     ← Geteilte Backend-Logik
│   ├── prompts.js           ← Claude-Prompts (das "Gehirn")
│   ├── claude.js            ← Anthropic-API-Wrapper
│   └── scraper.js           ← Anzeigen-Scraper (HTML → Text)
├── package.json
├── vercel.json
└── .env.example
```

**Datenfluss Schritt 1:**
```
PWA → POST /api/analyze (URL oder Text)
     → Backend: scraper.js holt URL (falls Link), bei Fehler → Fallback "paste"
     → Backend: claude.js ruft Anthropic mit prompts.js → strukturiertes JSON
     → PWA rendert: Ampel, Karten, Fragen-Block mit Copy-Button
```

**Datenfluss Schritt 2:**
```
PWA → POST /api/checklist (Fahrzeugdaten + ggf. Verkäufer-Antworten + Schritt-1-JSON)
     → Backend: claude.js ruft Anthropic mit Modell-Spezial-Prompt
     → PWA rendert: Krankheiten-Cards, Akkordeon-Checkliste, Verhandlungstipps
```

**Warum diese Architektur?**
- API-Key bleibt **sicher im Backend** — niemals im Frontend (sonst Klau in 5 Min.)
- PWA-Frontend ist **eine HTML-Datei** → einfach zu pflegen, einfach zu updaten
- **Vercel Serverless** = $0 für die ersten 100k Requests/Monat
- Direkt **wrappable als Native App** (siehe unten) ohne Code-Rewrite

---

## Setup & Deployment

### 1. Voraussetzungen
- Node.js ≥ 18 ([nodejs.org](https://nodejs.org))
- Vercel-Account (kostenlos, [vercel.com](https://vercel.com))
- Anthropic-API-Key ([console.anthropic.com](https://console.anthropic.com))

### 2. Lokal einrichten
```bash
cd deinkfzpartner-app
npm install
cp .env.example .env.local
# .env.local öffnen, ANTHROPIC_API_KEY eintragen
npx vercel dev
# → http://localhost:3000
```

### 3. Auf Vercel deployen
```bash
npx vercel login
npx vercel link            # neu verknüpfen
npx vercel env add ANTHROPIC_API_KEY   # Key eingeben (Production + Preview)
npx vercel --prod
# → bekommst eine URL wie deinkfzpartner-check.vercel.app
```

### 4. Eigene Domain (z.B. check.deinkfzpartner.de)
- In Vercel Dashboard → Project → Settings → Domains
- DNS-Eintrag bei deinem Hoster: `CNAME check → cname.vercel-dns.com`
- Vercel kümmert sich um SSL automatisch.

---

## Kosten

**Vercel:** Hobby-Plan reicht für die ersten ~10.000 Nutzer/Monat → 0 €.

**Anthropic API:**
- Schritt 1 (Anzeigen-Analyse): ca. **0,8 Cent** pro Anfrage (Sonnet 4.5)
- Schritt 2 (Checkliste): ca. **1,5 Cent** pro Anfrage (längerer Output)
- Bei 1.000 Nutzern/Monat (jeder beide Schritte): **~ 23 €/Monat**

→ Bei 1 € pro Nutzung als Premium-Feature wäre das ~98 % Marge.

---

## Was noch fehlt für den Produktivbetrieb

### Pflicht vor Launch
- [ ] **Rate-Limiting** auf den API-Endpoints (gegen Missbrauch). Empfehlung: [Upstash Ratelimit](https://github.com/upstash/ratelimit-js) (gratis Tier).
- [ ] **CAPTCHA / Cloudflare Turnstile** vor dem Submit-Button (gegen Bots, die deinen Claude-Key leerräumen).
- [ ] **Datenschutz-Hinweis** (DSGVO): Nutzer wissen lassen, dass Anzeigentext zu Anthropic in den USA geht. Ein Satz im Footer reicht juristisch nicht — bitte mit Anwalt sprechen.
- [ ] **Impressum + AGB** verlinken — auf die der Hauptseite verweisen.
- [ ] **Eigene Domain + SSL** (s.o.).

### Nice-to-have nach Launch
- [ ] **Login + Verlauf** (Käufer kann frühere Analysen wieder aufrufen). Empfehlung: [Clerk](https://clerk.com) oder [Supabase Auth](https://supabase.com).
- [ ] **PDF-Export der Checkliste** (zum Ausdrucken/Mitnehmen)
- [ ] **Push-Notifications**: „Du hast eine Anzeige analysiert vor 3 Tagen — schon hingefahren?"
- [ ] **Affiliate-Links** zu Werkstatt-Tools (Lampe, OBD-Stecker), die der Käufer mitnehmen sollte
- [ ] **Lead-Funnel** zu deinkfzpartner.de — wenn Empfehlung "rot" ist: „Lieber den persönlichen Begleitservice buchen?"

---

## Migrationspfad zur Native App (iOS + Android)

Der Code ist so gebaut, dass du später ohne Rewrite zur echten Native App migrieren kannst. Drei Optionen, von schnell zu aufwändig:

### Option A — Capacitor (empfohlen)
[Capacitor](https://capacitorjs.com) macht aus einer PWA in einer Stunde eine native iOS/Android-App.
```bash
npm install @capacitor/core @capacitor/cli
npx cap init "DeinKFZPartner Check" "de.deinkfzpartner.check" --web-dir=public
npx cap add ios
npx cap add android
npx cap open ios       # öffnet Xcode
npx cap open android   # öffnet Android Studio
```
Du brauchst:
- **Apple Developer Account**: 99 €/Jahr
- **Google Play Console**: 25 € einmalig
- Mac für iOS-Build (kein Mac → [GitHub Actions](https://github.com/maxim-lobanov/setup-xcode) baut für dich)
- App Store Review: 1–7 Tage

### Option B — Expo + React Native
Komplettes Rewrite des Frontends in React Native. **Backend-Code (api/, lib/) bleibt identisch.** Mehr Aufwand, aber echte Native-Performance.

### Option C — Native (Swift + Kotlin)
Maximaler Aufwand, maximale Performance. Nur sinnvoll, wenn die App enorm wächst. Backend-Code bleibt auch hier identisch.

**Mein Rat:** Starte mit Option A (Capacitor). Wenn die App nach 6 Monaten 5.000+ Nutzer hat, migriere zu Option B.

---

## Wartung der Claude-Prompts

Die ganze "Intelligenz" der App liegt in `lib/prompts.js`. Wenn du:
- neue Modell-Krankheiten kennst (z.B. neue Probleme bei aktuellen Modellen) → in den `SYSTEM_CHECKLIST`-String aufnehmen.
- merkst, dass Claude Fragen zu lasch stellt → den `SYSTEM_ANALYZE` schärfer formulieren.
- ein neues Output-Feld brauchst (z.B. „CO2-Steuer-Schätzung") → ins JSON-Schema im User-Prompt einfügen + im Frontend-Rendering ergänzen.

**Faustregel:** Prompts ändern → mit 5 echten Anzeigen testen → committen.

---

## Lizenz / Eigentum

Code gehört dir, Alex. Kein Open-Source — Eigentum von DeinKFZPartner.
Die Claude-Prompts sind dein wichtigstes Asset; behandle sie wie Geschäftsgeheimnis.

---

## Schnellstart-Checkliste

- [ ] Code per ZIP runterladen oder in dein eigenes GitHub-Repo schieben
- [ ] Anthropic-API-Key holen
- [ ] `npx vercel` ausführen, mit GitHub verknüpfen
- [ ] `ANTHROPIC_API_KEY` als Vercel Environment Variable setzen
- [ ] Eine Test-Anzeige durchschicken
- [ ] Eigene Domain (`check.deinkfzpartner.de`) verbinden
- [ ] Auf Handy zur Startseite gehen → "Zum Homescreen hinzufügen" → fühlt sich an wie native App ✅

Bei Problemen: einfach die Frontend-Console im Browser öffnen + Vercel-Logs checken.

**Viel Erfolg, Alex.** 🚗
