export type Theme = "light" | "dark";
export const THEME_KEY = "dp-theme";

/** Runs before first paint (inlined in <head>) so there is no flash. */
export const noFlashScript = `(function(){try{var t=localStorage.getItem('${THEME_KEY}');if(t!=='light'&&t!=='dark'){t=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}document.documentElement.setAttribute('data-theme',t)}catch(e){document.documentElement.setAttribute('data-theme','light')}})();`;
