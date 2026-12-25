androidTV({
  id: 'android_tv', look: 'google', remote: 'googler', brand: 'ANDROID TV', logo: 'Google TV', found: 'Android TV: TCL Smart TV (simulated), Android 12',
  title: 'Clean up an Android TV', intro: 'For other Android TV and Google TV sets. The tool turns off ad and usage services, and can set ad-blocking DNS.',
  rowName: 'Top picks for you', liveName: 'Live TV', note: 'The 90-second health check is shortened here.', junk: 'Ad, personalisation and usage reporting services.', homeNote: 'They stay for now. The home screen swap is Sony only.',
  ad: { scene: 'car', title: 'Norda E4', text: 'The quiet way out of town. Book a test drive.', button: 'Learn more' }, apps: APPS, quick: ['YouTube', 'Netflix', 'Prime Video', 'Disney+'],
  appList: ['YouTube', 'Netflix', 'Prime Video', 'Disney+', 'Spotify', 'Live TV'], trackers: [],
  packages: [['com.google.android.feedback', 'usage reporting'], ['com.android.tv.feedbackconsent', 'usage reporting'], ['com.android.adservices.api', 'ads and personalisation'], ['com.android.ondevicepersonalization.services', 'ads and personalisation'], ['com.android.federatedcompute.services', 'ads and personalisation']],
});
