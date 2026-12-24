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

**The Amazon home screen and its ads stay.** Fire OS does not let another launcher
own the Home button. `--launcher` must refuse to run on this profile. Turning off
the ad and autoplay options in the TV's own settings is the safe improvement.

## Speed

Same animation settings as [Android TV](../android-tv/README.md#speed-and-dns).
Private DNS is not offered until confirmed to work on Fire OS.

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
