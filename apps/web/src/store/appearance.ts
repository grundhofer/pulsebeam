// appearance.ts: the chosen theme and motion setting. The values live on <html> and in localStorage
// (lib/appearance.ts); the store lets the views follow them.
import { create } from "zustand";
import { readSetting, writeSetting, type Theme } from "../lib/appearance";

type Appearance = {
  theme: Theme;
  reduceMotion: boolean;
  setTheme(theme: Theme): void;
  setReduceMotion(on: boolean): void;
};

const themeNow = (): Theme => {
  const set = readSetting("theme");
  return set === "light" || set === "dark" ? set : "system";
};

export const useAppearance = create<Appearance>()((set) => ({
  theme: themeNow(),
  reduceMotion: readSetting("motion") === "reduce",
  setTheme(theme) {
    writeSetting("theme", theme === "system" ? null : theme);
    set({ theme });
  },
  setReduceMotion(on) {
    writeSetting("motion", on ? "reduce" : null);
    set({ reduceMotion: on });
  },
}));

// „Hell oder Dunkel“ in the site's head is the copy's theme-button.js: it sets the attribute and the stored key
// itself and says so with this event. The store follows, so the command palette shows the same choice.
document.addEventListener("sb-theme-change", () => useAppearance.setState({ theme: themeNow() }));
