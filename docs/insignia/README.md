# Insignia (Fire TV)

Status: **untested.** Detected as Fire TV by the `amazon.hardware.fire_tv` feature.

The current Insignia models found at Best Buy run Amazon's Fire TV, not Google
TV. This profile is for those. An Insignia running Roku or another system without
ADB is not supported. Vega OS devices are not Android and cannot be cleaned this
way; no Insignia TV was found using it.

## Enable access

1. Settings > Device & Software > About > select the device name 7 times.
2. Developer options > turn on ADB debugging.
3. Run `adb connect TV_IP:5555` and accept the prompt on the TV.

## Packages

| Package | Purpose | List |
|---|---|---|
| `com.amazon.tv.acr` | Recognises what is on screen, for tracking | default |
| `com.amazon.tv.alexadestination` | Alexa shopping | optional |
| `com.amazon.ags.app` | GameCircle | optional |
| `com.amazon.tv.tahoe` | FreeTime (children's profiles) | optional |
| `com.amazon.bueller.music` | Amazon Music | optional |
| `com.amazon.bueller.photos` | Amazon Photos | optional |

`acr` was confirmed disabled on an Amazon Omni QLED with Fire OS 7. The others
come from a 2021 list with no model stated, so they stay optional.

Not included:

| Package | Reason |
|---|---|
| `com.amazon.tv.launcher` | Home screen; no source replaced it safely |
| `com.amazon.venezia` | App store; needed to install and update apps |
| `com.amazon.wifilocker` | Wi-Fi password sync; possible loss of saved networks |
| `com.amazon.ceviche` | Purpose unknown |
| `com.amazon.hybridadidservice`, `com.amazon.dp.logger`, `com.amazon.neo.minerva`, `com.amazon.wirelessmetrics.service` | Likely ads or telemetry; candidates once tested |

## Home screen

**This tool leaves the Amazon home screen and its ads in place**, and `--launcher`
refuses to run. Amazon's launcher is a protected package and Fire OS has no
working default-launcher setting, so the Sony method cannot work here.

A workaround does exist. [dumbtv's launcher][dumbtv] is an app that watches for
Amazon's home screen and immediately puts itself in front. Its project lists these
Insignia sets as passing its setup, without saying whether each used the launcher:

| Model code | Sets | Fire OS |
|---|---|---|
| `AFTEAMR311` | Fire TV Edition | 6.7 |
| `AFTJMST12` | NS-43DF710NA19 | 6.7 |
| `AFTDCT31` | F30 50"/58", DF710 65" | 7.7 |
| `AFTMD002` | Fire TV Edition | 7.7 |
| `AFTHY7ABBA` | F50 50"/55" | 8.1 |

Doing this ourselves would mean writing and maintaining an Android app. dumbtv's
launcher can be installed without the rest of dumbtv, so use that if wanted. It is
separate from this tool: `--restore` does not remove it, and it has its own undo.

## Speed

Same animation settings as [Android TV](../android-tv/README.md#speed-and-dns).
`--dns` refuses to run: Private DNS is not confirmed to work on Fire OS.

## Manual recovery

```sh
adb shell pm enable --user 0 com.amazon.tv.acr
```

## Sources

- [I debloated my Fire TV](https://fossfeed.com/noted/i-debloated-my-fire-tv)
- [Fire TV command list, 2021](https://gist.github.com/FrenchBen/1476e45815504b6dcc33c10ebd1d47dc)
- [SSD Nodes debloat guide](https://www.ssdnodes.com/learn/debloat-android-tv-with-claude-code)
- [PCWorld on debloating risks](https://www.pcworld.com/article/3266473/please-dont-use-ai-hacks-to-debloat-your-tv.html)
- [Insignia F50 listing](https://bestbuy.com/product/insignia-50-class-f50-series-led-4k-uhd-smart-fire-tv/J2FPJKSFV4)
- [dumbtv launcher][dumbtv] and [tested models](https://github.com/humblemuzzu/dumbtv)

[dumbtv]: https://github.com/humblemuzzu/dumbtv/blob/main/launcher/README.md
