# TV-Reconfig: design and plan

Status: **steps 1, 2, 4 (Sony only) and 5 built, tested only against a fake TV.**
Step 3 not started.
For personal use. Research date: 2026-12-24.

## Goal

Run one command on a Mac. It detects which TV it is talking to, shows what it
would change, and on confirmation removes ads and bloat. Everything it does can
be undone with one command.

Supported first: [generic Android TV / Google TV](android-tv/README.md),
[Sony](sony/README.md), [Insignia](insignia/README.md),
[Samsung](samsung/README.md) (DNS check and guided steps only).

**Non-goals:** root, custom firmware, LG/Roku, YouTube or other in-app
ads, our own launcher, a GUI.

**Failure would be:** a TV that cannot reach its home screen, settings or HDMI
inputs. When cleaning and safety conflict, safety wins.

## Approaches

| Approach | For | Against |
|---|---|---|
| **A. Python script driving `adb` (chosen)** | Standard library only, easy to undo, `adb` already installed | Needs a computer |
| B. App installed on the TV | No computer after setup | A normal app cannot disable other packages; still needs ADB |
| C. DNS blocking only | Works on any brand | Does not remove bloat or change the home screen |

DNS blocking is still included as an optional step in A.

Existing tools to compare against before building: CleanYourTV, tv-detox,
dumbtv, Deepblue_Bravia. PCWorld reports that the first two have left some TVs
in boot loops, so their package lists must not be copied without checking.

## User interface

There are two, and neither needs custom design work.

**On the TV:** use an existing launcher (Projectivy) instead of building one.
Android TV and Sony only; Fire TV does not let another launcher own Home.

**On the Mac:** plain terminal output. Nothing changes without `--apply`.

```text
$ python3 tvclean.py 192.0.2.10

Found: Sony BRAVIA (Google TV, Android 12)   profile: sony

Would disable:
  com.google.android.feedback       usage reporting
  com.android.tv.feedbackconsent    usage reporting
Would set:
  animation scales                  1.0 -> 0.5
Not on this TV: 3 packages, skipped

Dry run, nothing changed. Add --apply to continue.
```

| Command | Effect |
|---|---|
| `tvclean.py IP` | Detect and preview |
| `tvclean.py IP --apply` | Make the previewed changes, reboot, check, undo if unhealthy |
| `tvclean.py IP --apply --optional` | Also include the optional list |
| `tvclean.py IP --launcher PACKAGE` | Sony: preview making an installed app the home screen; add `--apply` to do it |
| ... `--apply --disable-stock` | Also disable the stock launcher, if the swap needs it |
| `tvclean.py IP --dns [HOST]` | Android TV, Sony: preview ad-blocking DNS; add `--apply` to set it |
| `tvclean.py IP --check` | Show what an update has undone |
| `tvclean.py IP --restore` | Undo everything this tool changed |

## Detection

A Samsung TV is recognised first, by its local API on port 8001. Otherwise,
read over ADB, first match wins:

1. `pm list features` contains `amazon.hardware.fire_tv` -> `insignia` (Fire TV)
2. `ro.product.manufacturer` is `Sony` -> `sony`
3. `pm list features` contains `android.software.leanback` -> `android_tv`
4. Anything else -> stop without changing anything

Fire TVs may identify themselves as Amazon rather than by the brand on the
bezel. The tool therefore reports "Fire TV" and does not claim to have
confirmed Insignia. The exact values need checking on real TVs.

## Safety rules

1. **Allowlist only.** Never disable a package because its name looks like junk.
2. **Disable, never uninstall:** `pm disable-user --user 0 PACKAGE`.
3. **Save state first.** Before the first change, write previous settings and
   planned packages to `state/SERIAL.json`. Keyed by serial because IPs change.
4. **Restore only our changes.** Packages already disabled stay disabled.
5. **Check every result.** Re-read `pm list packages -d`; do not trust the
   command having run. A refused package is reported and skipped.
6. **Launcher swap order:**
   1. Install the new launcher.
   2. Confirm Android lists it as a Home app. If not, stop.
   3. Disable the setup package, then the stock launcher.
   4. Confirm Home resolves to the new launcher.
   5. If not, re-enable both stock packages immediately.
7. **Reboot check.** Boot loops only show up after a restart, so every
   `--apply` ends with one. The TV must finish booting, keep the same system
   process for 90 seconds and still have the same Home app. If not, everything
   is restored automatically and checked again.
8. **Restore keeps retrying** for 5 minutes, because a looping TV may only
   answer for a few seconds at a time.
9. **Protected packages.** Launchers, Settings, system UI and the Sony packages
   linked to losing Settings are refused even if someone adds them to a list.
10. **Keep Wi-Fi owners.** Android deletes the networks an app saved when that
    app is disabled, which would also cut off ADB. Such packages are skipped.
11. **Validate input:** the IP, DNS hostname, and package names in list files.

This cannot rescue a TV whose ADB never comes back, or catch a loop slower than
90 seconds. An unreachable TV is reported as unknown, never as success.

ADB is the only way back after a bad launcher change. The tool must tell the
user to leave debugging on until the TV has survived a reboot, then to turn it
off, because open network debugging is itself a security risk.

## File structure

```text
TV-Reconfig/
├── tvclean.py              entry point: detects the TV, runs its script
├── test_tvclean.py
├── tvs/
│   ├── adb.py              shared engine: disable, reboot check, restore
│   ├── android_tv/         clean.py, packages.txt
│   ├── sony/               clean.py (includes launcher swap), packages.txt
│   ├── insignia/           clean.py, packages.txt
│   └── samsung/            clean.py, domains.txt, steps.txt
├── state/                  saved TV state, git-ignored
└── docs/                   plan.md and one folder per TV type
```

Each folder has its own script. The safety logic for Android-based TVs is shared
in `adb.py`, so a fix there reaches all of them. Sony loads the Android TV list
and then its own. A list line is
`default|optional  PACKAGE  # what it does`.

## Build order

The launcher sequence for step 4 is in the [Sony doc](sony/README.md#launcher-swap)
and replaces safety rule 6 for Google TV.

| Step | Work | Done when |
|---|---|---|
| 1 | Connect, detect, preview | Correct profile shown for a real TV; nothing changed |
| 2 | Apply and restore packages and animation scales | Disabled list is identical before apply and after restore |
| 3 | Reboot test on each TV type | Home, Settings, HDMI, remote, Wi-Fi and casting work |
| 4 | Launcher swap (Android TV, Sony) | Home works after reboot, and restore works |
| 5 | Optional Private DNS | Set, and restored to its previous value |

Steps 1 and 2 can be written and tested against fake ADB output. Steps 3 to 5
need real TVs. A profile stays marked untested until it passes step 3.

## Known limits

- Firmware updates can turn packages back on. `--check` shows which.
- Some users report a Google TV update that stops Projectivy taking over Home.
- Disabling some setup or Wi-Fi packages can erase saved Wi-Fi networks.
- Package names vary by model and firmware.

## Open question

Which exact Sony and Insignia models are available for testing?
