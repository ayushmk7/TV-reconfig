# Sony BRAVIA

Status: **untested by us.** Detected by `ro.product.manufacturer` = `Sony`.

Sony TVs run Android TV or Google TV, so access, shared packages and recovery
come from the [Android TV profile](../android-tv/README.md). This page covers
the differences.

## Sony packages

The list is in [tvs/sony/packages.txt](../../tvs/sony/packages.txt). Every entry
comes from [Deepblue_Bravia's debloat.sh][debloat], whose author ran it on one TV:
an A80CJ with Android 12. That script gives no purpose per package, so ours are
inferred from the names.

- **Default:** Samba TV and Sony promotions.
- **Optional:** help, support, demo and extra apps.

Packages on neither list, on purpose:

| Package | Reason |
|---|---|
| `com.sony.dtv.tvx` | On Deepblue's "boot loops or core features" list |
| `com.sony.dtv.b2b.hotelmode`, `com.sony.dtv.demomode`, `com.sony.rvu` | Named in a Reddit warning about losing Settings. Deepblue removed `hotelmode` without reporting trouble, but the sources conflict, so we keep it |
| AirPlay, HomeKit, voice search, phone remote, tuner | Real features; Deepblue's author simply did not use them |
| `com.sony.dtv.sonyshelf` | Only seen in a forum search result |

The first two rows are blocked in code, along with Deepblue's other protected
packages: WebView, Katniss (voice/search), text to speech, fused location and
the screensaver.

## Launcher swap

Status: **built, tested only against a fake TV.** Needs Google TV with
`com.google.android.apps.tv.launcherx`; the tool refuses otherwise.

1. Install a launcher, such as Projectivy, from the Play Store on the TV.
2. Preview. A wrong package name prints the Home apps that are installed.

   ```sh
   python3 tvclean.py TV_IP --launcher PACKAGE
   ```

3. Add `--apply`. The stock launcher stays enabled as a fallback.
4. Press Home on the real remote. If the old screen opens, or the tool says the
   stock launcher still owns Home, run it again with `--apply --disable-stock`.

`--restore` brings back the stock launcher **and** undoes package cleanup.

| Protection | Why |
|---|---|
| Swap runs separately from cleanup | A failure has one possible cause |
| Stops if a stock package owns saved Wi-Fi | Disabling it would delete the network and cut off ADB. Forget and rejoin the network in Settings first |
| Disables `setupwraith` before `launcherx` | The setup app can otherwise take Home and crash-loop |
| Checks Home before rebooting, then again after | Undoes the swap if the new launcher is not Home |

| Evidence from others | Result |
|---|---|
| Deepblue, A80CJ, Android 12 | Worked with both stock packages disabled |
| Mustafa, BRAVIA, model not stated | Worked by setting Home, stock launcher enabled |
| tv-detox, a BRAVIA | Setup app took Home until it was disabled as well |
| tv-detox, some Chromecasts | Kept restarting with `launcherx` off until factory reset. One reason the swap is Sony only |
| Mustafa, Hisense, Android TV 10 | Failed: Home button did nothing |

Unknown: Android 13 and newer, and whether Google updates undo the swap.

## Sources

- [tv-detox](https://github.com/Ansub/tv-detox)
- [Deepblue_Bravia](https://github.com/mihawk-99/Deepblue_Bravia), [debloat.sh][debloat], [launcher install.sh](https://raw.githubusercontent.com/mihawk-99/Deepblue_Bravia/main/launcher/install.sh)
- [Replace Google TV launcher without root](https://mustafa.net/2026/11/01/replace-google-tv-launcher-without-root/)
- [Reddit debloat guide](https://lr.in.psf.lt/r/bravia/comments/czuo7q/guide_android_tv_debloat_and_customization) and [Sony community thread](https://community.sony.bg/t5/android-tv/disabling-system-apps-via-adb/td-p/2403349): seen in search results only

[debloat]: https://raw.githubusercontent.com/mihawk-99/Deepblue_Bravia/main/debloat.sh
