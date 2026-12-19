// Сонорын өөрийн зурсан шугаман icon-уудын нэрс (components/Icon.tsx зурна).
// Утасны emoji ашиглахгүй: платформ бүр өөрөөр зурдаг, апп хямд харагдуулдаг (Tsepu, 12-15).
export const ICON_NAMES = [
  "coffee", "restaurant", "retail", "office", "tag",
  "idea", "alert", "chat", "moon", "sun", "snow",
  "pin", "locate", "expand", "compare", "chart", "map", "listing", "pencil", "check",
  "warning", "approx", "minus", "sparkle", "search", "cluster", "gem",
  "external", "phone", "laptop", "calculator", "sliders", "info", "heart", "back",
  "download", "quote", "clipboard", "wish", "clock",
] as const;
export type IconName = (typeof ICON_NAMES)[number];
