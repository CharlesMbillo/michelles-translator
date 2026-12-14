export type TargetLanguage = "sw" | "en";

export interface TranslationResult {
  text: string;
  match?: number;
  source?: string;
}

const LANGUAGE_LABELS: Record<TargetLanguage, string> = {
  sw: "Kiswahili",
  en: "English",
};

/**
 * MyMemory provides a no-key community translation endpoint for this MVP.
 * It is an external service: availability, quality and usage limits are not
 * controlled by Lugha Translator.
 */
export async function translateSpanish(
  text: string,
  target: TargetLanguage,
  signal?: AbortSignal,
): Promise<TranslationResult> {
  const params = new URLSearchParams({
    q: text.trim(),
    langpair: `es|${target}`,
  });

  const response = await fetch(
    `https://api.mymemory.translated.net/get?${params.toString()}`,
    {
      signal,
      headers: { Accept: "application/json" },
    },
  );

  if (!response.ok) {
    throw new Error(`Translation service returned HTTP ${response.status}.`);
  }

  const payload = await response.json();
  const translated = payload?.responseData?.translatedText;

  if (
    payload?.responseStatus !== 200 ||
    typeof translated !== "string" ||
    !translated.trim()
  ) {
    const detail =
      payload?.responseDetails ||
      `No ${LANGUAGE_LABELS[target]} translation was returned.`;
    throw new Error(detail);
  }

  return {
    text: decodeHtmlEntities(translated.trim()),
    match:
      typeof payload.responseData.match === "number"
        ? payload.responseData.match
        : undefined,
    source: "MyMemory",
  };
}

function decodeHtmlEntities(value: string): string {
  const doc = new DOMParser().parseFromString(value, "text/html");
  return doc.documentElement.textContent ?? value;
}
