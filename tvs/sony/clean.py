"""Sony BRAVIA: Android TV cleanup plus Sony packages, and the launcher swap."""
import re

from tvs import Stop, adb

# Disabled in this order: with only the launcher gone, the setup app can take
# over Home and crash-loop.
STOCK_HOME = "com.google.android.apps.tv.launcherx"
STOCK = ("com.google.android.tungsten.setupwraith", STOCK_HOME)


def home_apps(tv):
    """Installed, enabled apps that can act as Home: {package: component}."""
    out = adb.shell(tv, "cmd package query-activities --brief "
                    "-a android.intent.action.MAIN -c android.intent.category.HOME")
    return dict((c.split("/")[0], c)
                for c in re.findall(r"^\s*([\w.]+/[\w.$]+)\s*$", out, re.MULTILINE))


def swap_home(tv, component, original, stock):
    path = adb.state_path(tv)
    state = adb.load_state(path)
    state.setdefault("home", original)
    state["launcher"] = component
    adb.save_state(path, state)
    adb.set_home(tv, component)
    if stock:
        adb.apply(tv, stock, {})
        if set(stock) - adb.packages(tv, "-d"):
            raise Stop("the TV refused to disable its stock launcher")
    if adb.home(tv) != component:
        raise Stop("the stock launcher still owns Home"
                   + ("" if stock else "; --disable-stock may be needed on this TV"))


def launcher(tv, package, disable_stock, do_apply):
    apps = home_apps(tv)
    if package not in apps:
        raise Stop(f"{package} is not an installed Home app. Install it from the Play Store first.\n"
                   "Home apps on this TV: " + (", ".join(sorted(apps)) or "none"))
    if package in STOCK:
        raise Stop("That is the stock launcher. To go back to it: " + adb.undo_command(tv))
    original = adb.load_state(adb.state_path(tv)).get("home") or apps.get(STOCK_HOME)
    if not original:
        raise Stop(f"{STOCK_HOME} is not the stock launcher here, so a safe way back "
                   "is unknown. Nothing changed.")
    active = adb.packages(tv) - adb.packages(tv, "-d")
    stock = [p for p in STOCK if p in active] if disable_stock else []
    owners = adb.wifi_owners(tv) & set(stock)
    if owners:
        raise Stop(f"{', '.join(sorted(owners))} owns a saved Wi-Fi network, which would be deleted.\n"
                   "On the TV, forget the network and join it again in Settings, then retry. Nothing changed.")
    component = apps[package]
    if adb.home(tv) == component and not stock:
        print("It is already Home. Nothing to do.")
        return 0
    print(f"  set Home  {original} -> {component}")
    for name in stock:
        print(f"  disable   {name}")
    if not do_apply:
        print("Dry run, nothing changed. --apply makes these changes, then reboots the TV to check it.")
        return 0

    print("\nApplying...")
    try:
        swap_home(tv, component, original, stock)
    except (adb.TVError, Stop) as error:
        print(f"Swap failed: {error}")
        return adb.undo_and_check(tv)
    code = adb.finish(tv, component)
    if code == 0:
        print("Now press Home on the real remote; only you can check that button."
              + ("" if disable_stock else
                 "\nIf the old home screen opens, run this again with --disable-stock."))
    return code


def run(tv, args):
    if args.launcher:
        return launcher(tv, args.launcher, args.disable_stock, args.apply)
    return adb.clean(tv, ["android_tv", "sony"], args.apply, args.optional)
