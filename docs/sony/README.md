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

## Launcher swap: feasible, not built

| Evidence | Result |
|---|---|
| Deepblue, A80CJ, Android 12 | Works by disabling the two stock packages |
| Mustafa, BRAVIA, model not stated | Works by setting Home, stock launcher left enabled |
| Mustafa, Hisense, Android TV 10 | Failed: Home button did nothing |

Sequence for a Google TV BRAVIA:

1. Check who owns the saved Wi-Fi network. If it is `launcherx` or
   `setupwraith`, forget it and rejoin through Settings, or use Ethernet.
   Otherwise disabling that package takes the TV offline and ADB with it.
2. Install the launcher and confirm it is listed as a Home app.
3. Make it Home with `cmd role add-role-holder android.app.role.HOME PACKAGE`.
4. Press Home on the real remote. If that works, stop here: the stock launcher
   can stay enabled, which is the safer result.
5. Only if needed, disable `setupwraith` and then `launcherx`.
6. Reboot check, with the new launcher as the expected Home.

Restore must enable both stock packages **and** return the Home role to
`com.google.android.apps.tv.launcherx`.

Unknown: Android 13 and newer, older Android TV BRAVIAs that use a different
launcher package, and whether Google updates undo the swap.

## Sources

- [Deepblue_Bravia](https://github.com/mihawk-99/Deepblue_Bravia), [debloat.sh][debloat], [launcher install.sh](https://raw.githubusercontent.com/mihawk-99/Deepblue_Bravia/main/launcher/install.sh)
- [Replace Google TV launcher without root](https://mustafa.net/2026/11/01/replace-google-tv-launcher-without-root/)
- [Reddit debloat guide](https://lr.in.psf.lt/r/bravia/comments/czuo7q/guide_android_tv_debloat_and_customization) and [Sony community thread](https://community.sony.bg/t5/android-tv/disabling-system-apps-via-adb/td-p/2403349): seen in search results only

[debloat]: https://raw.githubusercontent.com/mihawk-99/Deepblue_Bravia/main/debloat.sh
