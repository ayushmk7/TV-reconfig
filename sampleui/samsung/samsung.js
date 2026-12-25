// Samsung: the tool checks DNS and prints steps; the owner does them with the remote.
// Output and menu paths follow tvs/samsung/clean.py, domains.txt and steps.txt.
const ADGUARD = '94.140.14.14';
const BLOCK = [['samsungads.com', 'Samsung ads'], ['ads.samsungads.com', 'Samsung ads'], ['config.samsungads.com', 'Samsung ads'], ['events.samsungads.com', 'Samsung ads'], ['samsungacr.com', 'screen recognition'], ['log-config.samsungacr.com', 'screen recognition'], ['log-ingestion.samsungacr.com', 'screen recognition'], ['rtb.adgrx.com', 'home screen ads'], ['tvx.adgrx.com', 'home screen ads']];
const ALLOW = [['lcprd1.samsungcloudsolution.net', 'app downloads, Smart Hub connection test'], ['osb.samsungqbe.com', 'app store'], ['osb-apps.samsungqbe.com', 'app store']];
const STEPS = ['', 'Do these on the TV. Menu names vary by model and year.', '', '1. Block ads', '   Settings > All Settings > Connection > Network > Network Status > IP Settings', `   > DNS Setting > Enter manually > ${ADGUARD}`, '2. Stop tracking', '   Settings > All Settings > General & Privacy > Terms & Privacy > Privacy Choices', '3. Stop things opening by themselves', '   Settings > All Settings > General & Privacy > Start Screen Option', '4. Remove apps you do not use', '   Home > Apps > settings (gear) > choose an app > Delete', '', 'This tool changed nothing: no reliable way was found to set these remotely on Samsung.'];
const check = (server, good) => async a => {
  await a.tty.cmd(server === ADGUARD ? '' : ` --dns ${server}`);
  await a.tty.out(['Found Samsung: QN90 (simulated), Tizen', '', `Checking DNS server ${server} from this computer:`]);
  await a.tty.out([...BLOCK.map(([d, p]) => [`  ${good ? 'ok   blocked   ' : 'BAD  works     '}  ${d}  (${p})`, good ? 'g' : 'r']), ...ALLOW.map(([d, p]) => [`  ok   works       ${d}  (${p})`, 'g'])], 130);
  await a.tty.out(good ? STEPS : ['', '9 not as wanted. Do not use this server on the TV as it is.']);
};
const path = async (d, ...names) => { await d.tap('home', 500); await d.tap('settings', 500); for (const n of ['All Settings', ...names]) await d.pick(n); };
const turnOff = async (d, S, ...pairs) => { for (const [k, name] of pairs) if (S()[k]) await d.pick(name); await d.wait(700); };
const state = () => window.demo.S;
const setDns = (value, back) => { const S = state(); S.dns = value; window.demo.ask('Restart to use the new DNS setting', 'Until then the TV may keep using the old one.', back); };

startTV({
  id: 'samsung', look: 'samsung', remote: 'samsungr', brand: 'SAMSUNG', logo: 'SAMSUNG<small>Smart TV</small>', quickbar: true,
  title: 'Clean up a Samsung TV', intro: 'The tool finds the TV and checks an ad-blocking DNS server. You then make four changes with the remote, or press Show me and watch.',
  rowName: 'Recommended by Samsung', liveName: 'Samsung TV Plus', tasksTitle: 'Four changes on the TV',
  note: 'On a real Samsung, ads may shrink rather than vanish.',
  ad: { scene: 'soda', title: 'Fizzo Lemon', text: 'Cold since this morning. Two for one all week.', button: 'Learn more' },
  apps: { ...APPS, 'Samsung TV Plus': { bg: '#1c4fd6', live: true, builtin: true, short: 'TV Plus', rc: '#8fb0ff' } }, quick: ['Netflix', 'Prime Video', 'Disney+', 'Samsung TV Plus'],
  start: { apps: ['Netflix', 'YouTube', 'Samsung TV Plus', 'Prime Video', 'Disney+', 'Shopping', 'Trivia Games', 'Spotify', 'Web Browser'], dns: 'auto', live: 'auto', vis: true, iba: true, voice: true, autorun: true, lastapp: true },
  end: { dns: ADGUARD, live: ADGUARD, vis: false, iba: false, autorun: false, lastapp: false, apps: ['Netflix', 'YouTube', 'Samsung TV Plus', 'Prime Video', 'Disney+', 'Spotify', 'Web Browser'] },
  booted: S => { S.live = S.dns; }, ads: S => S.live !== ADGUARD,
  traffic: S => ['ads.samsungads.com', 'osb-apps.samsungqbe.com', 'rtb.adgrx.com', ...(S.vis ? ['log-ingestion.samsungacr.com', 'log-config.samsungacr.com'] : []), 'lcprd1.samsungcloudsolution.net', 'events.samsungads.com', 'api.netflix.com'],
  blocked: (S, h) => S.live === ADGUARD && BLOCK.some(b => b[0] === h),
  commands: [
    { t: 'Run the tool', run: a => check(ADGUARD, true)(a) }, { t: 'Try OpenDNS instead', run: a => check('208.67.222.222', false)(a) },
  ],
  tasks: [
    { t: 'Block ads', d: `Set DNS to ${ADGUARD}, then restart.`, done: S => S.live === ADGUARD, act: async d => {
      if (state().live === ADGUARD) return; await path(d, 'Connection', 'Network', 'Network Status', 'IP Settings', 'DNS Setting', 'Enter manually');
      for (const c of ADGUARD) await d.pick(c); await d.pick('Done'); await d.pick('Restart now'); } },
    { t: 'Stop tracking', d: 'Viewing Information Services and personalised ads off.', done: S => !S.vis && !S.iba, act: async d => { await path(d, 'General & Privacy', 'Terms & Privacy', 'Privacy Choices'); await turnOff(d, state, ['vis', 'Viewing Information Services'], ['iba', 'Interest-Based Advertising']); await d.tap('home'); } },
    { t: 'Stop autoplay', d: 'TV Plus no longer starts when you switch on.', done: S => !S.autorun && !S.lastapp, act: async d => { await path(d, 'General & Privacy', 'Start Screen Option'); await turnOff(d, state, ['autorun', 'Autorun Smart Hub'], ['lastapp', 'Autorun Last App']); await d.tap('home'); } },
    { t: 'Remove unused apps', d: 'Built-in ones stay.', done: S => !S.apps.includes('Shopping') && !S.apps.includes('Trivia Games'), act: async d => {
      for (const a of ['Shopping', 'Trivia Games']) if (state().apps.includes(a)) { await d.tap('home', 500); await d.tap('apps', 500); await d.pick('gear'); await d.pick(a); await d.pick('Delete'); await d.wait(1200); } await d.tap('home'); } },
  ],
  settings: { t: 'All Settings', items: [
    { t: 'Picture' }, { t: 'Sound' },
    { t: 'Connection', items: [{ t: 'Network', items: [{ t: 'Network Status', d: 'Connected to the internet.', top: '<div class="link"><b>TV</b><i></i><b>Router</b><i></i><b>Internet</b></div>', items: [
      { t: 'IP Settings', items: [{ t: 'IP Setting', v: () => 'Automatic' }, { t: 'DNS Setting', v: () => state().dns === 'auto' ? 'Automatic' : state().dns, d: 'The DNS server looks up every address the TV contacts. An ad-blocking one refuses to look up ads.', items: [
        { t: 'Get automatically', go: back => setDns('auto', back) }, { t: 'Enter manually', go: back => window.demo.keypad('DNS server', v => setDns(v, back), back) }] }] }, { t: 'Retry' }] }, { t: 'Open Network Settings' }] }, { t: 'External Device Manager' }] },
    { t: 'General & Privacy', items: [
      { t: 'Terms & Privacy', items: [{ t: 'Privacy Choices', d: 'What this TV may collect.', items: [{ t: 'Viewing Information Services', s: 'Recognises what is on the screen', key: 'vis' }, { t: 'Interest-Based Advertising', s: 'Uses it to choose ads', key: 'iba' }, { t: 'Voice Recognition Services', s: 'Needed for voice control', key: 'voice' }] }] },
      { t: 'Start Screen Option', items: [{ t: 'Autorun Smart Hub', s: 'Opens Samsung TV Plus when the TV starts', key: 'autorun' }, { t: 'Autorun Last App', key: 'lastapp' }] }, { t: 'Power and Energy Saving' }] },
    { t: 'Support' }] },
});
