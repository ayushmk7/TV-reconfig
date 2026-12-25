# Android TV / Google TV

Status: **untested.** Base profile, also used by [Sony](../sony/README.md).

## Enable access

1. Settings > System > About > select the build number 7 times.
2. Developer options > turn on USB, network or wireless debugging (name varies).
3. Run `adb connect TV_IP:5555` and accept the prompt on the TV. TVs that offer
   wireless debugging with a code need `adb pair` first.

## Packages

| Package | Purpose | List |
|---|---|---|
| `com.google.android.feedback` | Usage reporting | default |
| `com.android.tv.feedbackconsent` | Usage reporting | default |
| `com.android.adservices.api` | Ads and personalisation | default |
| `com.android.ondevicepersonalization.services` | Ads and personalisation | default |
| `com.android.federatedcompute.services` | Ads and personalisation | default |
| `com.google.android.videos` | Google Play Movies & TV | optional |
| `com.google.android.play.games` | Google Play Games | optional |
| `com.google.android.youtube.tvmusic` | YouTube Music | optional |

The default five come from [one article][mustafa] that tested on a Xiaomi and a
Sony TV. The optional three come from [a setup script][oj7].
Streaming apps are never disabled automatically: only the owner knows which
ones they use.

## Home screen

`--launcher` currently works on [Sony](../sony/README.md#launcher-swap) only.

| Package | Role |
|---|---|
| `com.google.android.apps.tv.launcherx` | Stock Google TV launcher |
| `com.google.android.tungsten.setupwraith` | Setup; can turn the stock launcher back on |

One source says CleanYourTV warns that the setup package can take over Home and
crash-loop the system, so both must be handled together. Older Android TV uses a
different launcher package. If `launcherx` is absent, the swap must stop.

## Speed and DNS

- Set `window_animation_scale`, `transition_animation_scale` and
  `animator_duration_scale` to `0.5`.
- Optional ad-blocking DNS, Android 9 and newer, also on Sony:

  ```sh
  python3 tvclean.py TV_IP --dns            # preview, uses AdGuard
  python3 tvclean.py TV_IP --dns --apply
  ```

  The TV must still be able to look up names afterwards, or the old setting is put
  back within about a minute. It can break some apps, and AdGuard sees the names the
  TV looks up, so it is never on by default. It does not block YouTube ads.

## Manual recovery

```sh
adb shell pm enable --user 0 com.google.android.apps.tv.launcherx
adb shell pm enable --user 0 com.google.android.tungsten.setupwraith
adb shell settings put global private_dns_mode off
adb reboot
```

## Sources

- [Remove Google TV home screen ads][mustafa]
- [atv-setup.sh][oj7]
- [TechPP launcher guide](https://techpp.com/?p=253142)
- [SSD Nodes debloat guide](https://www.ssdnodes.com/learn/debloat-android-tv-with-claude-code)

[mustafa]: https://mustafa.net/2026/10/30/remove-google-tv-home-screen-ads/
[oj7]: https://gist.github.com/OJ7/db1bd80bba4c13913150e7555ba705b8
