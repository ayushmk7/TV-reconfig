# Samsung (Tizen)

Status: **DNS check verified against the live service on 2026-12-24. TV detection
and menu steps not tested on a real TV.**

Samsung TVs do not run Android, so nothing can be disabled over ADB. The tool
detects the TV, checks that an ad-blocking DNS server works, and prints the steps
to finish on the TV. It never changes the TV itself.

## Use

```sh
python3 tvclean.py TV_IP                 # TV must be on, same network
python3 tvclean.py TV_IP --dns SERVER    # check another DNS server, e.g. a Pi-hole
```

Steps come from [steps.txt](../../tvs/samsung/steps.txt), domains from
[domains.txt](../../tvs/samsung/domains.txt). `--apply`, `--restore` and
`--launcher` are refused on Samsung.

## What to expect

| Area | Result |
|---|---|
| Home screen ads | Fewer, amount unknown. One user reported them gone after blocking two of these domains; layout stays |
| Screen recognition (ACR) | Off in settings and blocked by DNS |
| Unused apps | Removed by hand if the TV allows it |
| Built-in apps, home screen | Stay |
| Ads inside YouTube and other apps | Stay |

## Why AdGuard DNS

Looked up from a Mac on 2026-12-24:

| Server | Ad and tracking domains blocked (of 9) | Store domains working (of 3) |
|---|---|---|
| AdGuard `94.140.14.14` | 9 | 3 |
| OpenDNS `208.67.222.222`, no account | 0 | 3 |

`acr0.samsungcloudsolution.com` was not blocked by either, so it is not on the
list; turning off Viewing Information Services matters as well.

AdGuard will see the domain names the TV looks up. To avoid that, run Pi-hole
and check it with `--dns`. Do not import the big Samsung blocklists whole: their
own comments report broken apps, store and Samsung TV Plus.

## Considered and left out

| Method | Reason |
|---|---|
| `sdb shell 0 vd_appuninstall ID` | Worked for one forum user on a QN93A. Others got no response or "can not uninstall app". No source showed how to restore an app |
| `sdb uninstall` | A 2026 report says built-in apps fail with error 132 |
| Replacing Home through a shell injection in `appinstall` | One unverified report, and no recovery steps given |

## Sources

- [Malwarebytes, March 2026](https://www.malwarebytes.com/blog/news/2026/03/samsung-tvs-stop-spying-on-viewers-in-texas-heres-how-to-disable-acr-anywhere): privacy menu path
- [Samsung blocklist and comments](https://gist.github.com/wassname/b594c63222f9e4c83ea23c818440901b): domains and breakage
- [Second blocklist](https://gist.github.com/hkamran80/779019103fcd306979411d44c8d38459)
- [SamyGO thread](https://forum.samygo.tv/viewtopic.php?p=112670) and [LLM Gateway post](https://llmgateway.io/blog/hack-samsung-tv-home-screen-with-ai): app removal
- The DNS, autorun and app removal menu paths are from general knowledge and
  still need checking on a TV
