androidTV({
  id: 'insignia', look: 'fire', remote: 'firer', brand: 'INSIGNIA', logo: 'fire tv', found: 'Fire TV: Amazon Insignia (simulated), Android 9', noDns: true,
  title: 'Clean up an Insignia TV', intro: 'Insignia sets run Fire TV. Tracking goes and menus speed up, but Amazon keeps its home screen and the ads on it.',
  rowName: 'Included with Prime', liveName: 'Live TV', note: 'The 90-second health check is shortened here.', junk: 'Screen recognition (ACR) off.', homeNote: 'They stay. Amazon protects its launcher.',
  ad: { scene: 'soda', title: 'Fizzo Lemon', text: 'Add to your next grocery order.', button: 'Shop now' }, apps: APPS, quick: ['Prime Video', 'Netflix', 'Disney+', 'Spotify'],
  appList: ['Prime Video', 'Netflix', 'YouTube', 'Disney+', 'Spotify', 'Shopping', 'Live TV'], trackers: ['screen recognition data'], packages: [['com.amazon.tv.acr', 'recognises what is on screen, for tracking']],
});
