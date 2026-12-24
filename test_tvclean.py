"""Runs the whole tool against a fake TV. Usage: python3 test_tvclean.py"""
import argparse
import contextlib
import io
import tempfile
import unittest
from pathlib import Path
from unittest import mock

import tvclean

IP = "192.0.2.10"
ADS = "com.android.adservices.api"
FEEDBACK = "com.google.android.feedback"
LEANBACK = "feature:android.software.leanback"


class FakeTV:
    def __init__(self, maker="Sony", features=LEANBACK):
        self.props = {"ro.product.manufacturer": maker, "ro.product.model": "X",
                      "ro.build.version.release": "12", "ro.serialno": "ABC123",
                      "sys.boot_completed": "1"}
        self.features = features
        self.installed = {ADS, FEEDBACK, "com.netflix.ninja", "com.already.off"}
        self.disabled = {"com.already.off"}
        self.settings = {k: "1.0" for k in tvclean.SCALES}
        del self.settings["animator_duration_scale"]  # unset on some TVs
        self.home = "com.stock/.Home"
        self.refuse = set()
        self.wifi_owner = "com.android.tv.settings"
        self.poison = None       # disabling this package causes the failure below
        self.failure = "crash"   # crash | reboot | home | stuck
        self.dead_after_reboot = False
        self.flaky = 0           # fail this many shell calls
        self.online = True
        self.pid = 100
        self.clock = 0
        self.changes = []

    def sick(self, kind):
        return self.poison in self.disabled and self.failure == kind

    def boot(self):
        self.props.pop(tvclean.MARKER, None)
        self.pid += 1

    def run(self, *args):
        if args[0] in ("connect", "disconnect"):
            return 0, "ok"
        command = args[2:]
        if not self.online:
            return 1, "offline"
        if command == ("get-state",):
            return 0, "device"
        if command == ("reboot",):
            self.boot()
            self.online = not self.dead_after_reboot
            return 0, ""
        if self.flaky:
            self.flaky -= 1
            return 1, "device offline"
        return self.shell(command[1])

    def shell(self, text):
        w = text.split()
        if text == "pm list features":
            return 0, self.features
        if text.startswith("pm list packages"):
            names = self.disabled if "-d" in w else self.installed
            return 0, "\n".join("package:" + n for n in sorted(names))
        if text == "dumpsys wifi":
            return 0, f"ID: 0 SSID: x cuid=1000 cname={self.wifi_owner} luid=1000"
        if w[0] == "pidof":
            if self.sick("crash"):
                self.pid += 1
            if self.sick("reboot"):
                self.boot()
            return 0, f"{self.pid}\n{self.props.get(tvclean.MARKER, '')}".strip()
        if w[0] == "getprop":
            if w[1] == "sys.boot_completed" and self.sick("stuck"):
                return 0, ""
            return 0, self.props.get(w[1], "")
        if w[0] == "setprop":
            self.props[w[1]] = w[2]
            return 0, ""
        if w[:2] == ["cmd", "package"]:
            return 0, "No activity found" if self.sick("home") or not self.home else "priority=0\n" + self.home
        if w[:2] == ["settings", "get"]:
            return 0, self.settings.get(w[3], "null")
        self.changes.append(text)
        if w[:2] == ["settings", "put"]:
            self.settings[w[3]] = w[4]
        elif w[:2] == ["settings", "delete"]:
            self.settings.pop(w[3], None)
        elif w[:2] == ["pm", "disable-user"]:
            if w[4] in self.refuse:
                return 255, "SecurityException"
            self.disabled.add(w[4])
        elif w[:2] == ["pm", "enable"]:
            self.disabled.discard(w[4])
        else:
            raise AssertionError(f"unexpected command: {text}")
        return 0, ""

    def sleep(self, seconds):
        self.clock += seconds


class Tests(unittest.TestCase):
    def use(self, tv):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.state = Path(folder.name) / "state"
        for patch in (mock.patch.object(tvclean, "run", tv.run),
                      mock.patch.object(tvclean, "STATE_DIR", self.state),
                      mock.patch("tvclean.time.sleep", tv.sleep),
                      mock.patch("tvclean.time.monotonic", lambda: tv.clock)):
            patch.start()
            self.addCleanup(patch.stop)
        self.original = (set(tv.disabled), dict(tv.settings))
        return tv

    def cli(self, *args):
        out = io.StringIO()
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(out):
            code = tvclean.main([IP, *args])
        return code, out.getvalue()

    def assert_original(self, tv):
        self.assertEqual((tv.disabled, tv.settings), self.original)

    def test_detection(self):
        cases = [("Amazon", "feature:amazon.hardware.fire_tv\n" + LEANBACK, "insignia"),
                 ("Sony", LEANBACK, "sony"), ("TCL", LEANBACK, "android-tv")]
        for maker, features, expected in cases:
            with self.subTest(expected):
                self.use(FakeTV(maker, features))
                self.assertEqual(tvclean.detect(IP)[0], expected)

    def test_unsupported_device_untouched(self):
        tv = self.use(FakeTV("Google", "feature:android.hardware.telephony"))
        self.assertEqual(self.cli("--apply")[0], 1)
        self.assertEqual(tv.changes, [])

    def test_preview_changes_nothing(self):
        tv = self.use(FakeTV())
        code, out = self.cli()
        self.assertEqual(code, 0)
        self.assertIn(ADS, out)
        self.assertEqual(tv.changes, [])
        self.assertFalse(self.state.exists())

    def test_apply_then_restore(self):
        tv = self.use(FakeTV())
        self.assertEqual(self.cli("--apply")[0], 0)
        self.assertEqual(tv.disabled, {ADS, FEEDBACK, "com.already.off"})
        self.assertEqual(set(tv.settings.values()), {"0.5"})
        self.assertEqual(self.cli("--restore")[0], 0)
        self.assert_original(tv)
        self.assertEqual(self.cli("--restore")[0], 1)  # nothing left to restore

    def test_second_apply_keeps_first_originals(self):
        tv = self.use(FakeTV())
        self.cli("--apply")
        tv.disabled.discard(ADS)  # as a firmware update would
        tv.settings["window_animation_scale"] = "2.0"
        self.assertEqual(self.cli("--apply")[0], 0)
        self.cli("--restore")
        self.assert_original(tv)

    def test_bad_boot_is_undone(self):
        for failure in ("crash", "reboot", "home", "stuck"):
            with self.subTest(failure):
                tv = self.use(FakeTV())
                tv.poison, tv.failure = ADS, failure
                code, out = self.cli("--apply")
                self.assertEqual(code, 1)
                self.assertIn("healthy again", out)
                self.assert_original(tv)

    def test_unreachable_after_reboot_is_not_success(self):
        tv = self.use(FakeTV())
        tv.dead_after_reboot = True
        code, out = self.cli("--apply")
        self.assertEqual(code, 1)
        self.assertIn("UNKNOWN", out)
        tv.online = True
        self.assertEqual(self.cli("--restore")[0], 0)  # state survived
        self.assert_original(tv)

    def test_restore_retries_flaky_tv(self):
        tv = self.use(FakeTV())
        self.cli("--apply")
        tv.flaky = 7
        self.assertEqual(self.cli("--restore")[0], 0)
        self.assert_original(tv)

    def test_refused_package_reported(self):
        tv = self.use(FakeTV())
        tv.refuse = {ADS}
        code, out = self.cli("--apply")
        self.assertEqual(code, 0)
        self.assertIn(f"REFUSED   {ADS}", out)

    def test_wifi_owner_is_kept(self):
        tv = self.use(FakeTV())
        tv.wifi_owner = ADS
        code, out = self.cli("--apply")
        self.assertEqual(code, 0)
        self.assertIn(f"Keeping {ADS}", out)
        self.assertNotIn(ADS, tv.disabled)

    def test_unknown_home_blocks_apply(self):
        tv = self.use(FakeTV())
        tv.home = ""
        self.assertEqual(self.cli("--apply")[0], 1)
        self.assertEqual(tv.changes, [])

    def test_shipped_lists_load(self):
        for profile in tvclean.PROFILES:
            self.assertTrue(tvclean.load_packages(profile, optional=True))

    def test_bad_lists_rejected(self):
        for line in ("default com.android.systemui", "default a.b;reboot", "defualt com.x.y"):
            with self.subTest(line), tempfile.TemporaryDirectory() as folder:
                target = Path(folder) / "tvs" / "android-tv"
                target.mkdir(parents=True)
                (target / "packages.txt").write_text(line)
                with mock.patch.object(tvclean, "ROOT", Path(folder)):
                    with self.assertRaises(tvclean.Stop):
                        tvclean.load_packages("android-tv")

    def test_target_validation(self):
        self.assertEqual(tvclean.parse_target(IP), IP + ":5555")
        self.assertEqual(tvclean.parse_target(IP + ":40000"), IP + ":40000")
        for bad in ("tv.local", "1.2.3", IP + ":99999", IP + ";reboot"):
            with self.assertRaises(argparse.ArgumentTypeError):
                tvclean.parse_target(bad)


if __name__ == "__main__":
    unittest.main()
