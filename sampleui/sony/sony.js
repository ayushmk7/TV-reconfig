androidTV({
  id: 'sony', look: 'google', remote: 'sonyr', brand: 'SONY', logo: 'SONY<small>BRAVIA</small>', found: 'Sony: Sony BRAVIA (simulated), Android 12', swap: true,
  title: 'Clean up a Sony TV', intro: 'The tool does everything from your computer, restarts the TV, and undoes its own changes if the TV does not come back healthy.',
  rowName: 'Top picks for you', liveName: 'Live TV', note: 'The 90-second health check is shortened here.', junk: 'Samba TV, Sony promotions, ad and usage services.',
  ad: { scene: 'car', title: 'Norda E4', text: 'The quiet way out of town. Book a test drive.', button: 'Learn more' }, apps: APPS, quick: ['Netflix', 'YouTube', 'Prime Video', 'Disney+'],
  appList: ['Netflix', 'YouTube', 'Prime Video', 'Disney+', 'Spotify', 'Live TV'], trackers: ['Samba TV viewing data'],
  packages: [['com.google.android.feedback', 'usage reporting'], ['com.android.tv.feedbackconsent', 'usage reporting'], ['com.android.adservices.api', 'ads and personalisation'], ['com.android.ondevicepersonalization.services', 'ads and personalisation'], ['com.android.federatedcompute.services', 'ads and personalisation'], ['tv.samba.ssm', 'Samba TV, viewing recognition for ads'], ['tv.samba.ssm.ui', 'Samba TV screens'], ['com.sony.dtv.promos', 'Sony promotions']],
});
