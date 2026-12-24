"""Generic Android TV / Google TV."""
from tvs import adb


def run(tv, args):
    return adb.clean(tv, ["android_tv"], args.apply, args.optional)
