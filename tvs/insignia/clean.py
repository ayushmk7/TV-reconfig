"""Insignia and other Fire TV televisions."""
from tvs import adb


def run(tv, args):
    return adb.clean(tv, ["insignia"], args.apply, args.optional)
