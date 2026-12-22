// Handys spielen immer quer. Eine Webseite darf den Bildschirm nicht überall drehen (auf dem
// iPhone nie), darum läuft das Spiel dort in einem Rahmen, und der Rahmen wird gedreht. Layout,
// Kamera und Finger rechnen im Rahmen ganz normal mit einem breiten Bildschirm.
export const PHONE = 600; // so schmal ist die kurze Seite höchstens, darüber ist es ein Tablet

// Vollbild, Adresse und Drehsperre gehören dem äußeren Fenster. Fremde Seiten bleiben außen vor.
export const outer = (() => {
  if (typeof window === 'undefined') return null;
  try { return window.top.document.documentElement.classList.contains('phone') ? window.top : window; } catch { return window; }
})();
export const unlink = () => { for (const w of new Set([outer, window])) w.history.replaceState(null, '', w.location.pathname); };

// Wohin der Rahmen kommt. Hochkant gehalten liegt seine linke Kante oben am Handy.
export function placeFrame({ width, height, top = 0, inset = {} }, tall = height > width) {
  const { top: t = 0, right: r = 0, bottom: b = 0, left: l = 0 } = inset;
  return tall
    ? { width: height, height: width, transform: `translate(${width}px,${top}px) rotate(90deg)`, inset: { left: t, top: r, right: b, bottom: l } }
    : { width, height, transform: `translate(0px,${top}px)`, inset: { top: t, right: r, bottom: b, left: l } };
}

export function embed() {
  const root = document.documentElement, frame = document.createElement('iframe'), url = new URL(location.href);
  url.searchParams.set('turned', '1'); // mit gleicher Adresse lädt kein Browser eine Seite in sich selbst
  frame.src = url; frame.title = document.title; frame.allow = 'fullscreen; autoplay; screen-wake-lock; web-share; clipboard-write';
  root.classList.add('phone'); document.body.className = ''; document.body.removeAttribute('data-mode'); document.body.replaceChildren(frame);

  const typing = () => { try { return !!frame.contentDocument.activeElement?.matches('textarea,input:not([type=range],[type=checkbox])'); } catch { return false; } };
  let tall;
  function fit() {
    const pad = getComputedStyle(document.body), inset = Object.fromEntries(['top', 'right', 'bottom', 'left'].map(k => [k, parseFloat(pad.getPropertyValue('padding-' + k)) || 0]));
    const seen = window.visualViewport, keys = typing() && seen;
    // Mit offener Tastatur ist der Platz fast quadratisch. Dann zählt, wie das Handy gehalten wird.
    const width = keys ? seen.width : document.body.clientWidth, height = keys ? seen.height : document.body.clientHeight;
    if (!width || !height) return;
    tall = !keys || tall === undefined ? height > width : screen.orientation ? screen.orientation.type.startsWith('portrait') : tall;
    const at = placeFrame({ width, height, top: keys ? seen.offsetTop : 0, inset }, tall);
    Object.assign(frame.style, { width: at.width + 'px', height: at.height + 'px', transform: at.transform });
    const page = frame.contentDocument?.documentElement; for (const k in at.inset) page?.style.setProperty('--inset-' + k, at.inset[k] + 'px');
  }
  frame.addEventListener('load', () => {
    for (const t of ['focusin', 'focusout']) frame.contentDocument.addEventListener(t, () => setTimeout(fit)); // danach stimmt activeElement
    fit(); frame.contentWindow.focus();
  });
  new ResizeObserver(fit).observe(document.body);
  for (const t of ['resize', 'scroll']) window.visualViewport?.addEventListener(t, fit);
  addEventListener('orientationchange', fit); fit();
}
