# Lugha Translator

A lightweight Spanish → Kiswahili + English learning-focused web app.

## MVP capabilities

- Translate Spanish into Kiswahili and English in parallel.
- Spanish voice input where the browser supports Web Speech Recognition.
- Listen to Spanish source text and translated Kiswahili and English outputs with browser speech synthesis.
- Copy source and translated text with one click.
- Keep the latest 20 translations in browser local storage (`localStorage`), with individual removal and full history clearing.
- Explore built-in example phrases from the phrasebook section or top bar trigger.
- Responsive layout for desktop and mobile with keyboard shortcut support (`Ctrl + Enter` / `Cmd + Enter`).

## Architecture

```text
Browser (React + TypeScript + Vite + Tailwind CSS)
  ├── Translation workspace
  │    ├── Spanish text entry / voice input (Web Speech Recognition)
  │    ├── Parallel translation requests (AbortController-managed)
  │    └── Kiswahili + English result cards
  ├── Learning tools
  │    ├── Browser text-to-speech (es-ES, sw-KE, en-GB)
  │    ├── Copy controls & starter example phrases
  │    └── Local translation history (up to 20 items)
  └── Translation service adapter (src/translation.ts)
       └── MyMemory public API (es→sw, es→en)
```

### Why this MVP uses MyMemory

This version uses the no-key MyMemory community endpoint so the app can be tried without setting up a paid account or backend. This is a prototype choice, not a service-level guarantee. Free service availability, request limits, privacy terms, and translation quality can change. Text entered for translation is sent to MyMemory; do not submit confidential or sensitive content.

### Current limitations

- Requires internet access for new translations.
- No guaranteed offline translation.
- Free public translation endpoints may rate-limit or become unavailable.
- Speech recognition and speech voices depend on browser, operating system, and installed language packs. Kiswahili speech output may not be available on every device.
- Automatic translations may miss context, idioms, and regional usage. Treat results as learning aids, not certified translations.

## Run locally

Requirements: Node.js 20.19+ or 22.12+ recommended.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (by default `http://localhost:3000`).

Type-check and create a production build:

```bash
npm run lint
npm run build
npm run preview
```

## Project structure

```text
.
├── index.html
├── metadata.json
├── package.json
├── tsconfig.json
├── vite.config.ts
├── README.md
└── src/
    ├── App.tsx
    ├── index.css
    ├── main.tsx
    ├── speech.d.ts
    └── translation.ts
```

## Suggested next increments

1. Expand the Spanish–Kiswahili learning phrasebook with human-reviewed translations by topic.
2. Add word-by-word vocabulary breakdowns, grammar notes, and example sentences.
3. Add pronunciation controls with explicit browser voice capability checks.
4. Evaluate alternative translation models and benchmark Spanish→Kiswahili quality with native speakers.
5. If deploying publicly at scale, route translation requests through a backend proxy with rate limits, abuse controls, and provider configuration. Never put private API credentials in browser code.
6. Add automated tests for translation parsing, error states, and history persistence.

## Translation quality and ethical use

Kiswahili varies by context and region. Review important translations with a fluent speaker. Clearly treat machine-generated results as learning aids rather than authoritative legal, medical, or official translations.
