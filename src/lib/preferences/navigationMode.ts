/** Preferência por dispositivo: abas travadas (padrão) ou rolagem livre entre módulos. */
export type NavigationMode = "abas" | "livre";

const storageKey = "orquestra-navigation-mode";
export const navigationModeEvent = "orquestra-navigation-mode-change";

export function readNavigationMode(): NavigationMode {
  try {
    return window.localStorage.getItem(storageKey) === "livre" ? "livre" : "abas";
  } catch {
    return "abas";
  }
}

export function saveNavigationMode(mode: NavigationMode) {
  try {
    window.localStorage.setItem(storageKey, mode);
  } catch {
    // Sem armazenamento local: a escolha vale só para esta sessão.
  }
  window.dispatchEvent(new CustomEvent<NavigationMode>(navigationModeEvent, { detail: mode }));
}
