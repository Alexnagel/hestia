// The states a launcher can start in, each in its own frame: await runStates()
window.runStates = async function () {
  const out = [];
  for (const [mode, want] of [['empty', 'Nothing on the go'], ['unreachable', 'Can’t reach the Plex service'], ['revoked', 'needs a new sign-in'], ['idle', 'Nothing on the go'], ['norecent', ''], ['ok', '']]) {
    await fetch('/control?mode=' + (mode === 'unreachable' ? 'ok' : mode));
    const f = document.createElement('iframe'); f.src = '/?glass=simple&n=' + Math.random() + (mode === 'unreachable' ? '&service=http://127.0.0.1:1' : ''); f.style.cssText = 'position:fixed;width:1920px;height:1080px;left:-4000px'; document.body.appendChild(f);
    await new Promise((r) => setTimeout(r, 1800));
    const w = /** @type {Window & typeof globalThis} */ (f.contentWindow), note = w.document.querySelector('.note')?.textContent || '';
    const k = (c) => w.document.dispatchEvent(new w.KeyboardEvent('keydown', { keyCode: c })); k(40); const row = w.Iris.state().row;
    // With nothing in the row, Down has to skip it.
    out.push((note.includes(want) && row === (mode === 'idle' ? 'tv' : want ? 'apps0' : 'plex') ? 'ok   ' : 'FAIL ') + mode + ': "' + note + '" down goes to ' + row);
    f.remove();
  }
  return out;
};
