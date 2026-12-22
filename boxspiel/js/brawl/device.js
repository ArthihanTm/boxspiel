// Was ein Handy zusätzlich kann: Vollbild, wacher Bildschirm, Vibration, Zurück-Taste.
// Fehlt etwas davon im Browser, läuft das Spiel einfach ohne weiter.
import { outer } from './turn.js';

export function device({ playing, busy, pause }) {
  const page = outer.document, root = page.documentElement, app = outer.matchMedia('(display-mode: standalone)');
  const can = { full: !!(page.fullscreenEnabled && root.requestFullscreen), buzz: !!navigator.vibrate, share: !!navigator.share };
  let touch = false, full = true, buzzing = true, entered = false, guarded = false, lock = null, asked = false, quiet = 0;

  // Geht nur direkt nach einer Berührung, darum bei jedem Loslassen im Kampf noch einmal.
  function immerse() {
    if (!touch || !full || !can.full || page.fullscreenElement || app.matches || !navigator.userActivation?.isActive) return;
    // Im Vollbild lässt sich der Bildschirm auf Android richtig quer stellen. Klappt das nicht, bleibt der Rahmen gedreht.
    root.requestFullscreen({ navigationUI: 'hide' }).then(() => { entered = true; return outer.screen.orientation.lock('landscape'); }).catch(() => {});
  }
  addEventListener('pointerup', () => { if (playing()) immerse(); });
  page.addEventListener('fullscreenchange', () => {
    if (page.fullscreenElement || !entered) return;
    entered = false; if (playing()) pause();
  });

  // Zurück pausiert den Kampf, statt die Seite zu verlassen.
  function guard() { if (touch && !guarded) { guarded = true; history.pushState('fight', ''); } }
  addEventListener('popstate', () => {
    guarded = false;
    if (busy()) { if (playing()) pause(); guard(); }
  });

  async function awake() {
    const want = touch && busy() && !document.hidden;
    if (want === !!lock || asked || !navigator.wakeLock) return;
    if (!want) { lock.release(); lock = null; return; }
    asked = true;
    try { lock = await navigator.wakeLock.request('screen'); lock.onrelease = () => { lock = null; }; } catch { /* etwa bei leerem Akku */ }
    asked = false;
  }
  document.addEventListener('visibilitychange', awake);

  return {
    can, awake,
    begin() { immerse(); guard(); awake(); },
    // pause hält Dauertreffer davon ab, das Handy durchgehend brummen zu lassen
    buzz(pattern, pause = 0) {
      const now = performance.now();
      if (!touch || !buzzing || !can.buzz || pause && now < quiet) return;
      quiet = now + pause; navigator.vibrate(pattern);
    },
    set touch(v) { touch = v; awake(); },
    set buzzing(v) { buzzing = v; },
    set full(v) { full = v; if (!v && page.fullscreenElement) page.exitFullscreen(); },
  };
}
