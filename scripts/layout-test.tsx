import { JSDOM } from 'jsdom';

/**
 * Layout stability check.
 *
 * jsdom does not do real layout, so pixel heights are unavailable. What it
 * CAN prove is the structural cause of the jumping: whether the same set of
 * elements exists in the mobile column across every phase. An element that
 * appears in one phase and vanishes in another is what moves everything else.
 */

const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
  url: 'http://localhost/', pretendToBeVisual: true
});
const g = globalThis as any;
g.window = dom.window; g.document = dom.window.document; g.navigator = dom.window.navigator;
g.HTMLElement = dom.window.HTMLElement; g.Node = dom.window.Node;
g.Event = dom.window.Event; g.KeyboardEvent = dom.window.KeyboardEvent;
g.MouseEvent = dom.window.MouseEvent; g.getComputedStyle = dom.window.getComputedStyle;
g.requestAnimationFrame = (cb: any) => setTimeout(() => cb(Date.now()), 0);
g.cancelAnimationFrame = (id: any) => clearTimeout(id);
g.IS_REACT_ACT_ENVIRONMENT = true;

async function main() {
  const React = await import('react');
  const { createRoot } = await import('react-dom/client');
  const { act } = React as any;
  const App = (await import('../App')).default;

  const container = document.getElementById('root')!;
  const root = createRoot(container);
  let pass = 0, fail = 0;
  const t = (n: string, c: boolean, e = '') => {
    if (c) { pass++; console.log(`  ok   ${n}`); } else { fail++; console.log(`  FAIL ${n}  ${e}`); }
  };
  const tick = async (ms: number) => { await act(async () => { await new Promise(r => setTimeout(r, ms)); }); };
  const $$ = (s: string) => Array.from(container.querySelectorAll(s)) as HTMLElement[];
  const click = async (el: HTMLElement | null) => {
    if (!el) throw new Error('missing element');
    await act(async () => { el.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true })); });
  };

  await act(async () => { root.render(React.createElement(App)); });

  const input = container.querySelector('#callsign') as any;
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value')!.set!;
    setter.call(input, 'LAYOUT'); input.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  });
  // The state picker is required, so every test has to satisfy it.
  const picker = container.querySelector('#statePicker') as any;
  await act(async () => {
    const set = Object.getOwnPropertyDescriptor(dom.window.HTMLSelectElement.prototype, 'value')!.set!;
    set.call(picker, 'Johor');
    picker.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  });
  await click($$('button').find(b => /fight|deploy|start/i.test(b.textContent ?? '')) ?? null);
  await tick(60);

  /** Count the persistent panels in the mobile column. */
  const census = () => ({
    beamReadout: $$('.md\\:hidden').filter(e => e.textContent?.includes('REFRACT')).length,
    log:         container.querySelectorAll('.crt-screen').length,
    coreGauges:  $$('[role="img"]').filter(e => e.getAttribute('aria-label')?.includes('generator')).length,
    board:       container.querySelectorAll('[role="gridcell"]').length
  });

  console.log('\n--- element census across phases ---');
  const snaps: Record<string, ReturnType<typeof census>> = {};

  snaps.ROLL = census();
  console.log('  ROLL  ', JSON.stringify(snaps.ROLL));

  await click(container.querySelector('[aria-label^="Roll for"]') as HTMLElement);
  await tick(900);
  snaps.ACTION = census();
  console.log('  ACTION', JSON.stringify(snaps.ACTION));

  const skip = $$('button').find(b => /skip/i.test(b.textContent ?? ''));
  if (skip) { await click(skip); await tick(120); }
  snaps.SHOOT = census();
  console.log('  SHOOT ', JSON.stringify(snaps.SHOOT));

  const fire = container.querySelector('[aria-label="Fire laser"]') as HTMLElement | null;
  if (fire) { await click(fire); await tick(2500); }
  snaps.AFTER_FIRE = census();
  console.log('  AFTER ', JSON.stringify(snaps.AFTER_FIRE));

  console.log('\n--- stability ---');
  const keys = Object.keys(snaps);
  const same = (field: keyof ReturnType<typeof census>) =>
    keys.every(k => snaps[k][field] === snaps[keys[0]][field]);

  /*
   * The telemetry strip was dropped from the phone layout to give the board
   * the height. What matters is that its count never CHANGES between phases:
   * an element that comes and goes is what shifted the whole column before.
   */
  t('beam readout count never changes between phases', same('beamReadout'),
    keys.map(k => `${k}:${snaps[k].beamReadout}`).join(' '));
  t('event log is present in every phase', same('log'),
    keys.map(k => `${k}:${snaps[k].log}`).join(' '));
  t('core gauges are present in every phase', same('coreGauges'),
    keys.map(k => `${k}:${snaps[k].coreGauges}`).join(' '));
  t('board keeps all 64 cells', same('board') && snaps.ROLL.board === 64);

  const bar = $$('div').find(d => /h-\[\d+px\]/.test(d.className) && d.className.includes('md:h-auto'));
  t('control bar has a locked mobile height', !!bar, bar?.className ?? 'not found');

  /*
   * The previous version of this test only counted whether elements EXISTED,
   * which let a regression through: the action buttons were rendered but the
   * panel had become a tall vertical stack that pushed them off screen. Check
   * that the mobile panel is laid out as a row, not a column.
   */
  const aside = container.querySelector('aside') as HTMLElement | null;
  t('side panel exists', !!aside);
  t('mobile panel is not force-stacked into a column',
    !!aside && !/(^|\s)flex-col(\s|$)/.test(aside.className),
    aside?.className ?? '');

  const mobileRow = $$('div').find(d => d.className.includes('md:contents'));
  t('mobile controls share one row', !!mobileRow, mobileRow?.className ?? 'not found');

  for (const label of ['Optics tip', 'Audio', 'Give up']) {
    const btn = container.querySelector(`[aria-label="${label}"]`) as HTMLElement | null;
    const insideRow = !!btn && !!mobileRow && mobileRow.contains(btn);
    t(`"${label}" button sits inside the control row`, insideRow);
  }

  const col = $$('div').find(d => d.className.includes('justify-start') && d.className.includes('md:justify-center'));
  t('mobile column is top-anchored, not centred', !!col);

  await act(async () => { root.unmount(); });
  console.log(`\n${pass} passed, ${fail} failed\n`);
  process.exit(fail === 0 ? 0 : 1);
}
main().catch(e => { console.error('CRASH', e); process.exit(1); });
