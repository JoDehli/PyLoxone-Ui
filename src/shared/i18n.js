import TEXTS from "../translations/index.js";

// Sprache von Home Assistant, z. B. "pt-BR", sonst deren Grundsprache; fehlende Texte sind englisch.
export const texts = (hass) => {
  const language = hass?.locale?.language ?? hass?.language ?? "en";
  return { ...TEXTS.en, ...TEXTS[language.split("-")[0]], ...TEXTS[language] };
};
