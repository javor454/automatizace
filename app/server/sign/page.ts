// Self-contained HTML page of the signature tablet (no build step, no external assets).
export function signPage(settings: Record<string, unknown>): string {
  return `<!doctype html>
<html lang="cs">
<head>
<meta charset="utf-8">
<title>Barkleys Sign</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #f4f6fa; color: #14213d; }
  main { padding: 16px 20px; }
  h1 { font-size: 16px; margin: 0 0 8px; color: #0b2545; letter-spacing: .5px; }
  .status { font-weight: 600; margin: 0 0 12px; }
  button { font: inherit; padding: 8px 14px; border-radius: 6px; border: 1px solid #0b2545; background: #0b2545; color: #fff; cursor: pointer; }
  button.secondary { background: #fff; color: #0b2545; }
  canvas { display: block; background: #fff; border: 2px dashed #8a9bb8; border-radius: 8px; touch-action: none; cursor: crosshair; margin-bottom: 10px; }
  .row { display: flex; gap: 8px; align-items: center; }
  .alert { color: #a4161a; margin: 8px 0; }
  .done { color: #1b7f3b; font-size: 18px; font-weight: 700; }
  .spinner { width: 22px; height: 22px; border: 3px solid #c9d3e3; border-top-color: #0b2545; border-radius: 50%; animation: spin 1s linear infinite; }
  @keyframes spin { to { transform: rotate(360deg); } }
  [hidden] { display: none !important; }
</style>
</head>
<body>
<main>
  <h1>Barkleys Sign · podpisový tablet</h1>
  <p class="status" role="status" id="status">Odpojeno</p>

  <div id="disconnected"><button id="connect">Připojit tablet</button></div>
  <div id="connecting" class="row" hidden><div class="spinner" role="progressbar" aria-label="Načítání"></div></div>
  <div id="offline" hidden>
    <p class="alert" role="alert" id="offline-message"></p>
    <button id="retry">Zkusit znovu</button>
  </div>

  <div id="pad" hidden>
    <canvas id="canvas" width="520" height="190" aria-label="Plocha pro podpis"></canvas>
    <div class="row">
      <button id="clear" class="secondary">Smazat</button>
      <button id="confirm">Potvrdit podpis</button>
    </div>
    <p class="alert" role="alert" id="pad-error"></p>
  </div>

  <div id="expired" hidden>
    <p class="alert" role="alert">Relace vypršela.</p>
    <button id="restart">Začít znovu</button>
  </div>

  <p id="done" class="done" hidden>Podpis byl odeslán.</p>
</main>
<script>
const S = ${JSON.stringify(settings)};
const $ = (id) => document.getElementById(id);
const sections = ['disconnected', 'connecting', 'offline', 'pad', 'expired', 'done'];
const show = (name, statusText) => {
  sections.forEach((s) => { $(s).hidden = s !== name; });
  if (statusText) $('status').textContent = statusText;
};

let ink = 0;
let strokes = [];
let idleTimer = null;
const canvas = $('canvas');
const ctx = canvas.getContext('2d');
ctx.lineWidth = 2.5; ctx.lineCap = 'round'; ctx.strokeStyle = '#0b2545';

function resetIdle() {
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => show('expired', 'Odpojeno'), S.idleTimeoutMs);
}

async function connect() {
  show('connecting', 'Připojování…');
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 5000);
    const res = await fetch('/api/tablet/status', { signal: ctrl.signal });
    clearTimeout(t);
    const body = res.ok ? await res.json() : null;
    if (!body || body.online !== true) throw new Error('offline');
    await new Promise((r) => setTimeout(r, 1200));
    clearPad();
    show('pad', 'Připojeno');
    resetIdle();
  } catch (e) {
    if (!S.showRetry) return; // keeps spinning
    $('offline-message').textContent = S.offlineMessage;
    show('offline', 'Odpojeno');
  }
}

function clearPad() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ink = 0;
  strokes = [];
  $('pad-error').textContent = '';
}

let last = null;
canvas.addEventListener('pointerdown', (e) => { last = [e.offsetX, e.offsetY]; strokes.push([last]); canvas.setPointerCapture(e.pointerId); resetIdle(); });
canvas.addEventListener('pointermove', (e) => {
  if (!last) return;
  const [x, y] = [e.offsetX, e.offsetY];
  ctx.beginPath(); ctx.moveTo(last[0], last[1]); ctx.lineTo(x, y); ctx.stroke();
  ink += Math.hypot(x - last[0], y - last[1]);
  last = [x, y];
  strokes[strokes.length - 1].push(last);
  resetIdle();
});
const endStroke = () => { last = null; };
canvas.addEventListener('pointerup', endStroke);
canvas.addEventListener('pointercancel', endStroke);

async function confirmSignature() {
  resetIdle();
  if (ink < S.minInk) {
    $('pad-error').textContent = 'Podpis je příliš krátký. Podepište se prosím znovu.';
    return;
  }
  const res = await fetch('/api/signatures', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ orderId: S.orderId, strokes }),
  });
  if (!res.ok) { $('pad-error').textContent = 'Podpis se nepodařilo uložit.'; return; }
  const { signatureId } = await res.json();
  clearTimeout(idleTimer);
  show('done', 'Podepsáno ✓');
  if (S.notifyParent && window.parent !== window) {
    window.parent.postMessage({ type: 'signed', orderId: S.orderId, signatureId }, S.parentOrigin);
  }
}

$('connect').addEventListener('click', connect);
$('retry').addEventListener('click', connect);
$('clear').addEventListener('click', () => { clearPad(); resetIdle(); });
$('confirm').addEventListener('click', confirmSignature);
$('restart').addEventListener('click', () => show('disconnected', 'Odpojeno'));
</script>
</body>
</html>`;
}
