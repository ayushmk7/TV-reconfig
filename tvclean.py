#!/usr/bin/env python3
"""Detect a TV and remove its ads and bloat, reversibly.

Android-based TVs are cleaned over ADB. Samsung TVs get a DNS check and steps to follow."""
import argparse
import ipaddress
import sys

from tvs import Stop, adb
from tvs.android_tv import clean as android_tv
from tvs.insignia import clean as insignia
from tvs.samsung import clean as samsung
from tvs.sony import clean as sony

ADB_TVS = {"android_tv": android_tv, "insignia": insignia, "sony": sony}


def parse_ip(text):
    try:
        return str(ipaddress.IPv4Address(text))
    except ValueError:
        raise argparse.ArgumentTypeError(f"not an IPv4 address: {text!r}")


def parse_target(text):
    host, _, port = text.partition(":")
    try:
        ipaddress.IPv4Address(host)
        if not 1 <= int(port or 5555) <= 65535:
            raise ValueError
    except ValueError:
        raise argparse.ArgumentTypeError(f"not an IPv4 address or IP:PORT: {text!r}")
    return f"{host}:{int(port or 5555)}"


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("tv", type=parse_target, metavar="IP[:PORT]")
    action = parser.add_mutually_exclusive_group()
    action.add_argument("--apply", action="store_true", help="make the changes, then reboot and check")
    action.add_argument("--restore", action="store_true", help="undo everything this tool changed")
    parser.add_argument("--optional", action="store_true", help="include optional packages")
    parser.add_argument("--launcher", metavar="PACKAGE",
                        help="Sony only: make this installed app the home screen, instead of cleaning")
    parser.add_argument("--disable-stock", action="store_true",
                        help="with --launcher: also disable the stock launcher")
    parser.add_argument("--dns", type=parse_ip, metavar="IP",
                        help=f"Samsung only: DNS server to check and use (default {samsung.ADGUARD})")
    args = parser.parse_args(argv)
    if args.launcher and (args.restore or args.optional):
        parser.error("--launcher cannot be combined with --restore or --optional")
    if args.disable_stock and not args.launcher:
        parser.error("--disable-stock needs --launcher")
    try:
        device = samsung.info(args.tv.split(":")[0])
        if device:
            return samsung.run(device, args)
        if args.dns:
            raise Stop("--dns is for Samsung, and no Samsung TV answered. Is it on?")
        if args.restore:  # before detection: a boot-looping TV may barely answer
            adb.restore(args.tv)
            return 0
        adb.connect(args.tv)
        profile, label = adb.detect(args.tv)
        print(f"Found {label}\nProfile: {profile}\n")
        if args.launcher and profile != "sony":
            raise Stop("Launcher swap is only supported on Sony. Nothing changed.")
        return ADB_TVS[profile].run(args.tv, args)
    except (adb.TVError, Stop) as error:
        print(f"Error: {error}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
