"""Shared engine for Android-based TVs: detect, disable, reboot check, restore."""
import json
import re
import shlex
import subprocess
import time
from pathlib import Path

from tvs import Stop

ROOT = Path(__file__).resolve().parent.parent
STATE_DIR = ROOT / "state"
# Losing one of these can cost Home, Settings or a working boot. A list file
# that names one is rejected, even if it was edited by hand.
NEVER = {
    "com.amazon.tv.launcher",
    "com.android.location.fused",
    "com.android.systemui",
    "com.android.tv.settings",
    "com.android.vending",
    "com.google.android.apps.tv.dreamx",
    "com.google.android.apps.tv.launcherx",
    "com.google.android.gms",
    "com.google.android.katniss",
    "com.google.android.tts",
    "com.google.android.tungsten.setupwraith",
    "com.google.android.tv.remote.service",
    "com.google.android.webview",
    "com.heytap.tv.livetv",
    "com.mediatek.tv.service",
    "com.mediatek.tvinput",
    "com.mediatek.wwtv.tvcenter",
    "com.oneplus.tv.factory",
    "com.oneplus.tv.remote",
    "com.sony.dtv.b2b.hotelmode",
    "com.sony.dtv.demomode",
    "com.sony.dtv.tvx",
    "com.sony.rvu",
    "com.tcl.inputmethod.international",
    "com.tcl.providers.config",
    "com.tcl.suspension",
    "com.tcl.tv",
    "com.tcl.tvinput",
    "com.tcl.useragreement",
    "org.droidtv.homeintentresolver",
}
SCALES = ("window_animation_scale", "transition_animation_scale", "animator_duration_scale")
FAST = 0.5
ADGUARD_HOST = "dns.adguard-dns.com"
MARKER = "debug.tvclean"  # debug.* properties vanish on reboot, so this proves one happened
RETRY_FOR = 300  # seconds to wait for a boot, or to keep trying a restore
WATCH_FOR = 90   # seconds a booted TV must stay stable; raise for slow TVs


class TVError(Exception):
    """The TV did not answer or refused; may succeed on retry."""


def run(*args):
    try:
        p = subprocess.run(["adb", *args], capture_output=True, text=True,
                           errors="replace", timeout=30)
    except FileNotFoundError:
        raise Stop("adb not found. Install it with: brew install android-platform-tools")
    except subprocess.TimeoutExpired:
        return 124, "adb timed out"
    return p.returncode, (p.stdout if p.returncode == 0 else p.stdout + p.stderr).strip()


def shell(tv, command):
    code, out = run("-s", tv, "shell", command)
    if code:
        raise TVError(out or f"command failed: {command}")
    return out


def connect(tv):
    if run("-s", tv, "get-state") == (0, "device"):
        return
    run("disconnect", tv)
    _, message = run("connect", tv)
    code, state = run("-s", tv, "get-state")
    if (code, state) != (0, "device"):
        raise TVError(f"cannot connect to {tv}: {message}; {state}")


def load_packages(folders, optional=False):
    found = {}
    for name in folders:
        for line in (ROOT / "tvs" / name / "packages.txt").read_text().splitlines():
            entry, _, purpose = line.partition("#")
            if not entry.strip():
                continue
            fields = entry.split()
            if (len(fields) != 2 or fields[0] not in ("default", "optional")
                    or not re.fullmatch(r"[A-Za-z]\w*(\.\w+)+", fields[1], re.ASCII)):
                raise Stop(f"bad line in tvs/{name}/packages.txt: {line}")
            if fields[1] in NEVER:
                raise Stop(f"refusing protected package {fields[1]} in tvs/{name}/packages.txt")
            if optional or fields[0] == "default":
                found[fields[1]] = purpose.strip()
    return found


def detect(tv):
    features = shell(tv, "pm list features")
    maker = shell(tv, "getprop ro.product.manufacturer")
    model = shell(tv, "getprop ro.product.model")
    version = shell(tv, "getprop ro.build.version.release")
    if "feature:amazon.hardware.fire_tv" in features:
        profile, kind = "insignia", "Fire TV"
    elif maker.lower() == "sony":
        profile, kind = "sony", "Sony"
    elif "feature:android.software.leanback" in features:
        profile, kind = "android_tv", "Android TV"
    else:
        raise Stop(f"{maker} {model} is not a supported TV. Nothing changed.")
    return profile, f"{kind}: {maker} {model}, Android {version}"


def packages(tv, flag=""):
    out = shell(tv, f"pm list packages {flag} --user 0")
    return {line[8:].strip() for line in out.splitlines() if line.startswith("package:")}


def home(tv):
    out = shell(tv, "cmd package resolve-activity --brief "
                    "-a android.intent.action.MAIN -c android.intent.category.HOME")
    last = out.splitlines()[-1].strip() if out else ""
    return last if "/" in last else ""


def set_home(tv, component):
    shell(tv, f"cmd package set-home-activity --user 0 {shlex.quote(component)}")


def put_setting(tv, key, value):
    shell(tv, f"settings delete global {shlex.quote(key)}" if value == "null"
          else f"settings put global {shlex.quote(key)} {shlex.quote(value)}")


def state_path(tv):
    serial = shell(tv, "getprop ro.serialno")
    if not re.fullmatch(r"[\w-]+", serial, re.ASCII):
        raise TVError(f"TV gave no usable serial number: {serial!r}")
    return STATE_DIR / f"{serial}.json"


def load_state(path):
    return json.loads(path.read_text()) if path.exists() else {"packages": [], "settings": {}}


def save_state(path, state):
    path.parent.mkdir(exist_ok=True)
    temp = path.with_suffix(".tmp")
    temp.write_text(json.dumps(state, indent=2) + "\n")
    temp.replace(path)


def wifi_owners(tv):
    """Apps that saved a Wi-Fi network. Disabling one deletes its network, and ADB with it."""
    return set(re.findall(r"cname=([\w.]+)", shell(tv, "dumpsys wifi")))


def make_plan(tv, folders, optional):
    wanted = load_packages(folders, optional)
    active = packages(tv) - packages(tv, "-d")
    for package in sorted(wifi_owners(tv) & active & set(wanted)):
        print(f"Keeping {package}: it owns a saved Wi-Fi network.")
        active.discard(package)
    settings = {}
    for key in SCALES:
        old = shell(tv, f"settings get global {key}")
        try:
            slow = old == "null" or float(old) > FAST
        except ValueError:
            slow = False  # unknown format: leave it alone
        if slow:
            settings[key] = old
    return {p: why for p, why in wanted.items() if p in active}, settings, len(wanted)


def apply(tv, plan, settings):
    before = home(tv)
    if not before:
        raise Stop("Cannot tell which app is Home, so a bad boot could not be "
                   "detected. Nothing changed.")
    path = state_path(tv)
    state = load_state(path)
    earlier = set(state["packages"])
    state["packages"] = sorted(earlier | set(plan))
    state["settings"] = {**settings, **state["settings"]}  # the first original value wins
    state["wanted"] = {**state.get("wanted", {}), **{key: str(FAST) for key in settings}}
    save_state(path, state)  # before any change, so an interrupted run can be undone

    for package in plan:
        try:
            shell(tv, f"pm disable-user --user 0 {package}")
        except TVError:
            pass  # judged by the re-read below
    for key in settings:
        put_setting(tv, key, str(FAST))

    disabled = packages(tv, "-d")
    for package in plan:
        print(f"  {'disabled' if package in disabled else 'REFUSED '}  {package}")
    state["packages"] = sorted(earlier | (set(plan) & disabled))
    save_state(path, state)
    return before


def reboot_check(tv, expected_home):
    """Reboot and watch the TV. Returns 'ok', 'bad' or 'unknown'."""
    shell(tv, f"setprop {MARKER} before")
    run("-s", tv, "reboot")
    seen = False
    deadline = time.monotonic() + RETRY_FOR
    while True:
        if time.monotonic() > deadline:
            return "bad" if seen else "unknown"
        time.sleep(5)
        try:
            connect(tv)
            if shell(tv, f"getprop {MARKER}") == "before":
                continue  # has not gone down yet
            seen = True
            if shell(tv, "getprop sys.boot_completed") == "1":
                break
        except TVError:
            pass

    # A looping TV restarts system_server (new pid) or the whole TV (marker gone).
    # ponytail: misses loops slower than WATCH_FOR; raise it if one ever appears.
    probe = f"pidof system_server; getprop {MARKER}"
    try:
        shell(tv, f"setprop {MARKER} watching")
        first = shell(tv, probe)
        if len(first.split()) != 2:
            return "bad"
        deadline = time.monotonic() + WATCH_FOR
        while time.monotonic() < deadline:
            time.sleep(10)
            try:
                connect(tv)
                if shell(tv, probe) != first:
                    return "bad"
            except TVError:
                pass  # network blip or reboot; the next good probe tells which
        connect(tv)
        return "ok" if shell(tv, probe) == first and home(tv) == expected_home else "bad"
    except TVError:
        return "bad"


def restore_once(tv):
    connect(tv)
    path = state_path(tv)
    if not path.exists():
        raise Stop("No saved state for this TV. Nothing to restore.")
    state = json.loads(path.read_text())
    for package in state["packages"]:
        try:
            shell(tv, f"pm enable --user 0 {shlex.quote(package)}")
        except TVError:
            pass  # judged by the re-read below
    left = packages(tv, "-d") & set(state["packages"])
    if left:
        raise TVError("still disabled: " + ", ".join(sorted(left)))
    for key, old in state["settings"].items():
        put_setting(tv, key, old)
    if "home" in state:  # after enabling packages, or there is nothing to switch to
        set_home(tv, state["home"])
    current = home(tv)
    if not current or current != state.get("home", current):
        raise TVError(f"Home is {current or 'missing'}, expected {state.get('home', 'any')}")
    path.unlink()
    return current


def restore(tv):
    """Undo everything and return the Home app. Keeps trying, because a
    boot-looping TV only answers for a few seconds at a time."""
    deadline = time.monotonic() + RETRY_FOR
    last = None
    while True:
        try:
            current = restore_once(tv)
            print("Restored everything this tool changed.")
            return current
        except TVError as error:
            if time.monotonic() > deadline:
                raise
            if str(error) != last:
                last = str(error)
                print(f"Waiting for TV, retrying: {last}")
            time.sleep(3)


def check(tv):
    """Report what no longer matches the changes made earlier. Read-only."""
    connect(tv)
    path = state_path(tv)
    if not path.exists():
        raise Stop("No saved state for this TV, so there is nothing to compare.")
    state = load_state(path)
    active = packages(tv) - packages(tv, "-d")
    drift = [f"{p} is on again" for p in state["packages"] if p in active]
    for key, wanted in state.get("wanted", {}).items():
        now = shell(tv, f"settings get global {key}")
        if now != wanted:
            drift.append(f"{key} is {now}, was set to {wanted}")
    current = home(tv)
    if state.get("launcher", current) != current:
        drift.append(f"Home is {current or 'missing'}, was set to {state['launcher']}")
    if not drift:
        print("Everything this tool changed is still in place.")
        return 0
    for line in drift:
        print(f"  {line}")
    print("\nA firmware update can cause this. Run the same --apply command as before to redo it.")
    return 1


def resolves(tv):
    """Can the TV itself look up a name? The ping does not need to be answered."""
    return "PING example.com (" in shell(tv, "ping -c 1 -W 2 example.com 2>&1; true")


def dns(tv, host, do_apply):
    """Set Android's Private DNS, and put it back at once if lookups stop working."""
    if (not re.fullmatch(r"[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+", host, re.ASCII)
            or host.rsplit(".", 1)[1].isdigit()):
        raise Stop(f"Android needs a DNS-over-TLS host name such as {ADGUARD_HOST}, not {host!r}.")
    sdk = shell(tv, "getprop ro.build.version.sdk")
    if not sdk.isdigit() or int(sdk) < 28:
        raise Stop("Private DNS needs Android 9 or newer. Set the DNS server in the TV's network settings instead.")
    wanted = {"private_dns_specifier": host, "private_dns_mode": "hostname"}
    old = {key: shell(tv, f"settings get global {key}") for key in wanted}
    if old == wanted:
        print("Already set. Nothing to do.")
        return 0
    for key, value in wanted.items():
        print(f"  set      {key}  {old[key]} -> {value}")
    if not do_apply:
        print("Dry run, nothing changed. Add --apply to make this change.")
        return 0
    if not resolves(tv):
        raise Stop("The TV cannot look up names even now. Fix its internet connection first. Nothing changed.")

    path = state_path(tv)
    before = load_state(path) if path.exists() else None
    state = load_state(path)
    state["settings"] = {**old, **state["settings"]}  # the first original value wins
    state["wanted"] = {**state.get("wanted", {}), **wanted}
    save_state(path, state)
    try:
        for key, value in wanted.items():
            put_setting(tv, key, value)
        time.sleep(5)  # let Android drop its old DNS connection before judging
        for _ in range(6):
            if resolves(tv):
                print(f"Lookups work through {host}. Check that your apps still play.\nTo undo: {undo_command(tv)}")
                return 0
            time.sleep(5)
        for key, value in old.items():
            put_setting(tv, key, value)
    except TVError as error:
        raise TVError(f"{error}\nStopped partway. To undo: {undo_command(tv)}")
    if before is None:
        path.unlink()
    else:
        save_state(path, before)
    print(f"The TV could not look up names through {host}, so the old DNS setting was put back.")
    return 1


def undo_command(tv):
    return f"python3 tvclean.py {tv} --restore"


def undo_and_check(tv):
    print("Restoring...")
    if reboot_check(tv, restore(tv)) == "ok":
        print("TV is healthy again with the changes undone.")
    else:
        print("Changes are undone, but the TV still does not look healthy. Unplug it for a minute, then check it.")
    return 1


def finish(tv, expected_home):
    """Reboot, judge the result, and undo it if the TV is unhealthy."""
    undo = undo_command(tv)
    print("Rebooting and watching the TV. This takes a few minutes; leave it on.")
    result = reboot_check(tv, expected_home)
    if result == "ok":
        print(f"TV rebooted and stayed stable. Check HDMI, remote, sound and Wi-Fi yourself.\nTo undo: {undo}")
        return 0
    if result == "unknown":
        print("Could not reach the TV after the reboot, so its health is UNKNOWN. Look at the TV.\n"
              f"If debugging was turned off or its IP or port changed, fix that. To undo: {undo}")
        return 1
    print("TV did not come back healthy.")
    return undo_and_check(tv)


def clean(tv, folders, do_apply, optional):
    """Disable the packages listed in these tvs/ folders."""
    plan, settings, listed = make_plan(tv, folders, optional)
    for package, purpose in plan.items():
        print(f"  disable  {package}  ({purpose})")
    for key, old in settings.items():
        print(f"  set      {key}  {old} -> {FAST}")
    print(f"\n{listed - len(plan)} listed packages absent, already disabled or kept.")
    if not plan and not settings:
        print("Nothing to do.")
        return 0
    if not do_apply:
        print("Dry run, nothing changed. --apply makes these changes, then reboots the TV to check it.")
        return 0

    print("\nApplying...")
    try:
        return finish(tv, apply(tv, plan, settings))
    except TVError as error:
        raise TVError(f"{error}\nStopped partway. To undo: {undo_command(tv)}")
