// Drives the launcher with remote-control keys in the browser and checks what happened.
// Run in the page: await runChecks()
window.runChecks = async function () {
  const out = [], wait = (ms) => new Promise((r) => setTimeout(r, ms)), S = () => Iris.state();
  const key = (t, k) => document.dispatchEvent(new KeyboardEvent(t, { keyCode: k, bubbles: true, cancelable: true }));
  const press = async (k, ms = 25) => { key('keydown', k); key('keyup', k); await wait(ms); };
  const ok = (name, v) => out.push((v ? 'ok   ' : 'FAIL ') + name + (v ? '' : ' ' + JSON.stringify(S())));
  const [L, U, R, D, OK, BACK] = [37, 38, 39, 40, 13, 461];
  const tiles = () => document.querySelectorAll('.tile.on').length;
  kit.home(); await wait(50);
  ok('starts on Plex in the dock', S().row === 'dock' && S().focus === 'cdp-30' && tiles() === 1);
  await press(L); ok('stops at the left edge', S().col === 0);
  for (let i = 0; i < 9; i++) await press(R); ok('stops at the right edge', S().col === 5);
  for (let i = 0; i < 5; i++) await press(L);
  await press(U); ok('Up enters the shelf', S().zone === 'shelf');
  await press(R); ok('Right turns the shelf', S().shelfAt === 1); await press(L); await press(L); ok('the shelf wraps round', S().shelfAt === 7);
  await press(OK); ok('OK opens that title', S().detail === '100'); await press(BACK); ok('Back returns to the shelf', S().zone === 'shelf' && !S().detail);
  await press(BACK); await press(D); ok('Down reaches Continue Watching', S().row === 'plex');
  for (let i = 0; i < 9; i++) await press(R); await wait(1500);
  const b = document.querySelector('.tile.on').getBoundingClientRect(); window.lastPoster = [b.left, b.top, b.right, b.bottom, innerWidth, innerHeight].map(Math.round); ok('the last card is fully on screen', S().col === 7 && b.right <= innerWidth && b.left >= 0 && b.bottom <= innerHeight + 1);
  await press(D); ok('Down reaches Recently Added TV', S().row === 'tv' && document.querySelector('.tile.on .sub').textContent === '17 episodes');
  await wait(400); ok('and names the row above the title', document.querySelector('#info .from').textContent === 'Recently Added TV');
  await press(R); ok('a season says which', document.querySelector('.tile.on .sub').textContent.startsWith('Season 3'));
  await press(D); ok('then Recently Added Films', S().row === 'films' && document.querySelector('.tile.on .sub').textContent === '2022');
  for (let i = 0; i < 9; i++) await press(R); await wait(900); ok('every picture passed has loaded', S().col === 4 && [...document.querySelectorAll('.wide img')].every((i) => !i.dataset.src && i.naturalWidth));
  await press(OK); await wait(250); ok('a new film offers Play', document.querySelector('.act').textContent === 'Play'); await press(BACK);
  await press(BACK); ok('Back goes to the start', S().row === 'dock' && S().col === 0);
  const gaps = [], k = document.querySelector('#plate').getBoundingClientRect().width / 1828;
  for (let i = 0; i < 6; i++) {
    await wait(700);
    const p = document.querySelector('#plate').getBoundingClientRect(), t = document.querySelector('.tile.on').getBoundingClientRect();
    gaps.push(Math.round(Math.min(t.left - p.left, p.right - t.right, t.top - p.top, p.bottom - t.bottom) / k));
    if (i < 5) await press(R);
  }
  ok('the focused app stays inside the dock border: ' + gaps, gaps.every((g) => g >= 16));
  await press(BACK);
  await press(R); await press(R); for (let i = 0; i < 4; i++) await press(D); await press(R); await press(D); ok('the grid keeps its column, or the nearest', S().row === 'apps1' && S().col === 0);
  await press(D); ok('Down reaches the inputs', S().row === 'inputs'); await press(D); ok('stops at the bottom', S().row === 'inputs');
  kitLog.length = 0; await press(R); await press(OK, 350); ok('opens an input, sound output closed first', JSON.stringify(kitLog[0]) === '["open","input","i1",false]');
  kit.home(); await press(R); kitLog.length = 0; await press(OK, 350); ok('opens an app, sound output closed first', JSON.stringify(kitLog[0]) === '["open","app","youtube.leanback.v4",false]');
  kit.cover(true); ok('sound output closed while covered', !Sound.state().open); kit.cover(false);
  // Hold OK for the options
  kit.home(); await wait(30); key('keydown', OK); await wait(620); key('keyup', OK); ok('holding OK opens the options', S().zone === 'menu');
  await press(OK); ok('Move picks the app up', S().moving && S().zone === 'row'); await press(R); await press(R); ok('arrows carry it', S().focus === 'cdp-30' && S().col === 2);
  await press(D); ok('and across rows', S().focus === 'cdp-30' && S().row === 'apps0' && S().col === 2); await press(U); await press(OK);
  ok('OK puts it down and saves the order', !S().moving && kit.store.order[2] === 'cdp-30');
  key('keydown', OK); await wait(620); key('keyup', OK); await press(D); await press(OK, 80); ok('Hide removes it and saves', kit.store.hidden.join() === 'cdp-30' && S().focus !== 'cdp-30');
  key('keydown', OK); await wait(620); key('keyup', OK); await press(D); await press(D); await press(OK, 120); ok('hidden apps come back in place', kit.store.hidden.length === 0 && document.querySelectorAll('.app').length === 13);
  kit.store.order = null;
  // Playing a title
  kit.home(); await press(D); while (S().col > 0) await press(L); kitLog.length = 0; await press(OK); await press(OK, 1200);
  ok('Play opens Plex first', kitLog[0] && kitLog[0][2] === 'cdp-30'); await wait(1500);
  const log = await (await fetch('/plexlog')).json(); ok('then starts the title on the TV', log.at(-1)[1] === '/player/playback/playMedia' && log.at(-1)[2] === 'tv1');
  await press(BACK); await press(R); await press(R); await press(OK); await wait(250);
  ok('a title part-way through offers Resume', [...document.querySelectorAll('.act')].map((e) => e.textContent).join() === 'Resume,Open Plex'); await press(BACK);
  ok('fast repeat leaves one focus', await (async () => { kit.home(); for (let i = 0; i < 40; i++) { key('keydown', [R, D, L, U][i % 4]); } await wait(50); return tiles() === 1; })());
  return out;
};
