import TEXTS from "../translations/index.js";

// Language of Home Assistant, e.g. "pt-BR", otherwise its base language; missing texts are in English.
export const texts = (hass) => {
  const language = hass?.locale?.language ?? hass?.language ?? "en";
  return { ...TEXTS.en, ...TEXTS[language.split("-")[0]], ...TEXTS[language] };
};
