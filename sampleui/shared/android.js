// Shared behaviour for the TVs the tool cleans over ADB. Output text follows tvs/adb.py.
function androidTV(o) {
  const scales = ['window_animation_scale', 'transition_animation_scale', 'animator_duration_scale'];
  const undo = 'To undo: python3 tvclean.py 192.0.2.10:5555 --restore';
  const found = [`Found ${o.found}`, `Profile: ${o.id}`, ''];
  const plan = S => S.cleaned ? ['', `${o.packages.length} listed packages absent, already disabled or kept.`, 'Nothing to do.']
    : [...o.packages.map(p => `  disable  ${p[0]}  (${p[1]})`), ...scales.map(k => `  set      ${k}  1.0 -> 0.5`), '', '0 listed packages absent, already disabled or kept.'];
  const badBoot = () => document.querySelector('#badboot')?.checked;
  const wipe = S => Object.assign(S, { cleaned: false, fast: false, dns: false, clean: false, drift: false });
  async function finish(a) {
    await a.tty.out(['Rebooting and watching the TV. This takes a few minutes; leave it on.']);
    if (badBoot()) {
      await a.restart(3);
      await a.tty.out([['TV did not come back healthy.', 'r'], 'Restoring...', 'Restored everything this tool changed.'], 500);
      wipe(a.S); await a.boot(); await a.sleep(1500); await a.tty.out([['TV is healthy again with the changes undone.', 'g']]); return;
    }
    await a.restart(); await a.sleep(2500); await a.tty.out([['TV rebooted and stayed stable. Check HDMI, remote, sound and Wi-Fi yourself.', 'g'], undo]);
  }
  const preview = async a => { await a.ready(); await a.tty.cmd(''); await a.tty.out([...found, ...plan(a.S)]); if (!a.S.cleaned) await a.tty.out(['Dry run, nothing changed. --apply makes these changes, then reboots the TV to check it.']); };
  const apply = async a => {
    await a.ready(); await a.tty.cmd(' --apply'); await a.tty.out([...found, ...plan(a.S)]); if (a.S.cleaned) return;
    await a.tty.out(['', 'Applying...', ...o.packages.map(p => `  disabled  ${p[0]}`)], 110); a.S.cleaned = a.S.fast = true; a.update(); await finish(a);
  };
  const dns = async a => {
    await a.ready(); await a.tty.cmd(' --dns --apply'); await a.tty.out(found);
    if (o.noDns) return a.tty.out([['Error: Private DNS is not confirmed to work on Fire TV. Nothing changed.', 'r']]);
    if (a.S.dns) return a.tty.out(['Already set. Nothing to do.']);
    await a.tty.out(['  set      private_dns_specifier  null -> dns.adguard-dns.com', '  set      private_dns_mode  opportunistic -> hostname']); await a.sleep(1200);
    a.S.dns = true; await a.tty.out([['Lookups work through dns.adguard-dns.com. Check that your apps still play.', 'g'], undo]);
  };
  const swap = async a => {
    await a.ready(); await a.tty.cmd(' --launcher com.spocky.projengmenu --apply'); await a.tty.out(found);
    if (!o.swap) return a.tty.out([['Error: Launcher swap is only supported on Sony. Nothing changed.', 'r']]);
    if (a.S.clean) return a.tty.out(['It is already Home. Nothing to do.']);
    await a.tty.out(['  set Home  com.google.android.apps.tv.launcherx -> com.spocky.projengmenu', '', 'Applying...']); a.S.clean = true; a.update(); await finish(a);
    if (a.S.clean) await a.tty.out(['Now press Home on the real remote; only you can check that button.', 'If the old home screen opens, run this again with --disable-stock.']);
  };
  const changed = S => S.cleaned || S.dns || S.clean || S.drift;
  const check = async a => {
    await a.ready(); await a.tty.cmd(' --check'); const S = a.S;
    if (!changed(S)) return a.tty.out([['Error: No saved state for this TV, so there is nothing to compare.', 'r']]);
    if (!S.drift) return a.tty.out([['Everything this tool changed is still in place.', 'g']]);
    await a.tty.out([...o.packages.map(p => `  ${p[0]} is on again`), '', 'A firmware update can cause this. Run the same --apply command as before to redo it.']);
  };
  const restore = async a => {
    await a.ready(); await a.tty.cmd(' --restore'); if (!changed(a.S)) return a.tty.out([['Error: No saved state for this TV. Nothing to restore.', 'r']]);
    await a.sleep(900); wipe(a.S); a.home(); await a.tty.out([['Restored everything this tool changed.', 'g']]);
  };
  const updateTV = async a => { await a.ready(); a.toast('Installing system update', 2200); await a.sleep(2400); if (a.S.cleaned) { a.S.cleaned = false; a.S.drift = true; } await a.restart(); a.say('(The simulated TV installed a firmware update. Try Check.)'); };
  startTV({
    ...o, tasksTitle: 'What changes', start: { apps: o.appList, cleaned: false, fast: false, dns: false, clean: false, drift: false, autorun: false },
    end: { cleaned: true, fast: true, dns: !o.noDns, clean: !!o.swap }, ads: S => !S.clean, note: o.note,
    options: '<label class="opt"><input type="checkbox" id="badboot">Make the TV fail to start after changes</label>',
    commands: [{ t: 'Preview', run: preview }, { t: 'Apply', run: apply }, { t: 'Ad-blocking DNS', run: dns }, { t: 'Swap home screen', run: swap }, { t: 'Check', run: check }, { t: 'Restore', run: restore }, { t: 'Fake a firmware update', run: updateTV }],
    tasks: [
      { t: 'Junk and tracking apps off', d: o.junk, done: S => S.cleaned, act: apply, cmd: 1, b: 'Apply' },
      { t: 'Faster menus', d: 'Animations run at half length.', done: S => S.fast },
      o.noDns ? { t: 'Ad-blocking DNS', d: 'Not available: unconfirmed on Fire OS.', done: () => false } : { t: 'Ad-blocking DNS', d: 'Ad and tracking addresses do not load.', done: S => S.dns, act: dns, cmd: 1, b: 'Set' },
      o.swap ? { t: 'Clean home screen', d: 'A launcher you installed replaces the stock one. This is what removes home screen ads.', done: S => S.clean, act: swap, cmd: 1, b: 'Swap' } : { t: 'Home screen ads', d: o.homeNote, done: () => false },
    ],
    traffic: S => [...(S.cleaned ? [] : o.trackers), 'time.android.com', 'googleads.g.doubleclick.net', 'api.netflix.com', 'app-measurement.com', 'www.youtube.com'],
    blocked: (S, h) => S.dns && /doubleclick|app-measurement|samba|amazon-adsystem/.test(h),
    settings: { t: 'Settings', d: 'The tool works over the network, so nothing here needs changing.', items: [{ t: 'Network & Internet', v: () => 'Connected' }, { t: 'Display & Sound' }, { t: 'Apps' }, { t: 'System', items: [{ t: 'About', items: [{ t: 'Build number', s: 'Select 7 times to allow debugging' }] }, { t: 'Developer options', items: [{ t: 'Network debugging', s: 'Turn off when you are finished', v: () => 'On' }] }] }] },
  });
}
const APPS = {
  Netflix: { bg: '#111', fg: '#e50914', rc: '#ff4a52', short: 'NETFLIX' }, YouTube: { bg: '#f4f4f4', fg: '#d9150b', rc: '#ff5a50' }, 'Prime Video': { bg: '#0f79af', rc: '#6cc7f5', short: 'prime' }, 'Disney+': { bg: '#0b2a6b', rc: '#8fb4ff' },
  Spotify: { bg: '#1db954', fg: '#08150c' }, 'Web Browser': { bg: '#4b5fc4', builtin: true }, 'Shopping': { bg: '#e2702b' }, 'Trivia Games': { bg: '#7d3cc0' }, 'Live TV': { bg: '#38424d', live: true, builtin: true },
};
