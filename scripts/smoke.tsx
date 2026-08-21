import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
  url: 'http://localhost/', pretendToBeVisual: true
});
const g = globalThis as any;
g.window = dom.window;
g.document = dom.window.document;
g.navigator = dom.window.navigator;
g.HTMLElement = dom.window.HTMLElement;
g.Node = dom.window.Node;
g.Event = dom.window.Event;
g.KeyboardEvent = dom.window.KeyboardEvent;
g.MouseEvent = dom.window.MouseEvent;
g.getComputedStyle = dom.window.getComputedStyle;
g.requestAnimationFrame = (cb: any) => setTimeout(() => cb(Date.now()), 0);
g.cancelAnimationFrame = (id: any) => clearTimeout(id);
g.localStorage = dom.window.localStorage;
g.IS_REACT_ACT_ENVIRONMENT = true;

// Pretend the player turned the effects down on a previous visit. Modules read
// this at import time, so it has to be in place before anything loads.
g.localStorage.setItem('laserwar.audio.v1', JSON.stringify({
  muted: false, sfxVolume: 0.15, musicVolume: 0.1
}));

const errors: string[] = [];
const origError = console.error;
console.error = (...args: any[]) => { errors.push(args.map(String).join(' ')); origError(...args); };

async function main() {
  const React = await import('react');
  const { createRoot } = await import('react-dom/client');
  const { act } = React as any;
  const audio = await import('../services/audio');
  const App = (await import('../App')).default;

  const container = document.getElementById('root')!;
  const root = createRoot(container);

  let pass = 0, fail = 0;
  const t = (name: string, cond: boolean, extra = '') => {
    if (cond) { pass++; console.log(`  ok   ${name}`); }
    else { fail++; console.log(`  FAIL ${name} ${extra}`); }
  };
  const tick = async (ms: number) => {
    await act(async () => { await new Promise(r => setTimeout(r, ms)); });
  };
  const $ = (sel: string) => container.querySelector(sel) as HTMLElement | null;
  const $$ = (sel: string) => Array.from(container.querySelectorAll(sel)) as HTMLElement[];
  const click = async (el: HTMLElement | null) => {
    if (!el) throw new Error('element not found');
    await act(async () => { el.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true })); });
  };

  await act(async () => { root.render(React.createElement(App)); });
  console.log('\n--- saved audio settings ---');
  // Regression: restore() used to run before its own variables were declared,
  // so the ReferenceError was swallowed and saved levels never came back --
  // you turned the effects down, reloaded, and the slider was back at default.
  t('saved effects volume is restored', audio.getSfxVolume() === 0.15, `got ${audio.getSfxVolume()}`);
  t('saved music volume is restored', audio.getMusicVolume() === 0.1, `got ${audio.getMusicVolume()}`);
  audio.setSfxVolume(0.42);
  t('changing effects volume is written back',
    JSON.parse(localStorage.getItem('laserwar.audio.v1')!).sfxVolume === 0.42);
  audio.setSfxVolume(5);
  t('volume clamps at 100%', audio.getSfxVolume() === 1, `got ${audio.getSfxVolume()}`);
  audio.setSfxVolume(-3);
  t('volume clamps at 0%', audio.getSfxVolume() === 0, `got ${audio.getSfxVolume()}`);
  audio.setSfxVolume(0.5);

  console.log('\n--- mount & lobby ---');
  t('lobby renders', !!$('#callsign'));

  // Empty callsign must be rejected with a visible message, not an alert().
  await click($$('button').find(b => /fight|deploy|start/i.test(b.textContent ?? '')) ?? null);
  t('empty name is rejected inline', !!container.textContent?.match(/Masukkan nama|Enter your name/));

  // Name filled but no state chosen: deploying must still be refused.
  {
    const inp = $('#callsign') as any;
    await act(async () => {
      const set = Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value')!.set!;
      set.call(inp, 'CMDR'); inp.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
    });
    await click($$('button').find(b => /fight|deploy|start/i.test(b.textContent ?? '')) ?? null);
    t('missing state blocks start', !!container.textContent?.match(/Sila pilih negeri|choose your state/));
    t('board did not start', $$('[role="gridcell"]').length === 0);
  }

  const input = $('#callsign') as any;
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value')!.set!;
    setter.call(input, 'CMDR');
    input.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  });

  // Pick the hardest AI so the smoke test exercises the full planner.
  // The state picker is required, so every test has to satisfy it.
  const picker = container.querySelector('#statePicker') as any;
  await act(async () => {
    const set = Object.getOwnPropertyDescriptor(dom.window.HTMLSelectElement.prototype, 'value')!.set!;
    set.call(picker, 'Johor');
    picker.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  });
  // Difficulty is labelled EASY / MODERATE / HARD. Look it up through the same
  // map the UI uses, so renaming a label never silently breaks this test again.
  const hardLabel = (await import('../state/gameReducer')).difficultyLabels.HARD;
  await click($$('button').find(b => b.textContent?.trim() === hardLabel) ?? null);
  await click($$('button').find(b => /fight|deploy|start/i.test(b.textContent ?? '')) ?? null);

  console.log('\n--- game start ---');
  const cells = $$('[role="gridcell"]');
  t('board renders 64 cells', cells.length === 64, `got ${cells.length}`);
  t('phase starts at the roll', !!container.textContent?.match(/Roll/i));

  console.log('\n--- player turn ---');
  await click($('[aria-label^="Roll for action points"]') ?? $('[aria-label="Rolling"]'));
  await tick(900);
  t('roll grants AP and enters the set-up phase', !!container.textContent?.includes('Set up'), container.textContent?.slice(0, 120));

  console.log('\n--- rotation picker ---');
  {
    // Select a prism and open the rotate picker, then check the geometry.
    const prismCell = $$('[role="gridcell"]').find(c => c.querySelector('polygon[points^="2,98"]'));
    if (!prismCell) {
      console.log('  skip (no prism reachable this board)');
    } else {
      await click(prismCell);
      await tick(80);
      const rotateBtn = $$('button').find(b => b.textContent?.includes('Angle'));
      if (rotateBtn) {
        await click(rotateBtn);
        await tick(80);
      }
      const options = $$('[aria-label^="Set prism to"]');
      t('goniometer opens with four settings', options.length === 4, `got ${options.length}`);
      const disabled = options.filter(o => (o as HTMLButtonElement).disabled);
      t('the current angle is marked and not re-selectable', disabled.length === 1, `got ${disabled.length}`);
      t('the critical angle is shown on the dial',
        !!container.textContent?.includes('41.81'), container.textContent?.slice(0, 60));
    }
  }

  // A player who does not want to spend AP must still be able to reach the shot.
  const skip = $$('button').find(b => b.textContent?.includes('Hold and fire'));
  t('skip-to-fire escape hatch exists', !!skip);
  if (skip) { await click(skip); await tick(150); }
  const fire = $('[aria-label="Fire the laser"]');
  t('fire control appears in SHOOT phase', !!fire);

  if (fire) {
    await click(fire);
    await tick(2500);
  }

  console.log('\n--- audio settings ---');
  {
    const trigger = $$('button').find(b => b.textContent?.trim() === 'Audio');
    t('audio settings button present', !!trigger);
    if (trigger) {
      await click(trigger);
      await tick(80);
      const sfx = container.querySelector('#vol-sfx') as HTMLInputElement | null;
      const music = container.querySelector('#vol-music') as HTMLInputElement | null;
      t('effects and music have separate sliders', !!sfx && !!music);
      t('they are independent values', !!sfx && !!music && sfx.value !== music.value,
        `${sfx?.value} / ${music?.value}`);
      const previews = $$('button').filter(b => /Laser|Block hit|Explosion|Dice/.test(b.textContent ?? ''));
      t('every sound can be previewed', previews.length >= 4, `got ${previews.length}`);
      const mute = $$('button').find(b => /Sound is (on|off)/.test(b.textContent ?? ''));
      t('mute toggle present', !!mute);
      if (mute) {
        await click(mute);
        await tick(60);
        const sfx2 = container.querySelector('#vol-sfx') as HTMLInputElement;
        t('muting disables both sliders', sfx2.disabled);
        await click(mute);
        await tick(60);
      }
    }
  }

  console.log('\n--- ai turn ---');
  await tick(9000);
  const stillAlive = $$('[role="gridcell"]').length === 64;
  t('board intact after AI turn', stillAlive);
  t('AI produced log output', !!container.textContent?.match(/AI/i));

  console.log('\n--- teardown ---');
  await act(async () => { root.unmount(); });
  t('unmounts cleanly', true);

  const real = errors.filter(e =>
    !e.includes('not wrapped in act') &&
    !e.includes('Warning: ReactDOM.render')
  );
  t('no React errors logged', real.length === 0, real.slice(0, 2).join(' | '));

  console.log(`\n${pass} passed, ${fail} failed\n`);
  process.exit(fail === 0 ? 0 : 1);
}

main().catch(e => { console.error('SMOKE CRASH', e); process.exit(1); });
