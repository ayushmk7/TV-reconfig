"""Runs the whole tool against a fake TV. Usage: python3 test_tvclean.py"""
import argparse
import contextlib
import http.server
import io
import json
import socket
import tempfile
import threading
import unittest
from pathlib import Path
from unittest import mock

import tvclean
from tvs import Stop, adb
from tvs.samsung import clean as samsung
from tvs.sony import clean as sony

IP = "192.0.2.10"
ADS = "com.android.adservices.api"
FEEDBACK = "com.google.android.feedback"
LEANBACK = "feature:android.software.leanback"
SETUP, STOCK = sony.STOCK
STOCK_UI = STOCK + "/.Home"
NEW = "com.new.launcher"
NEW_UI = NEW + "/.Main"


class FakeTV:
    def __init__(self, maker="Sony", features=LEANBACK):
        self.props = {"ro.product.manufacturer": maker, "ro.product.model": "X",
                      "ro.build.version.release": "12", "ro.build.version.sdk": "31", "ro.serialno": "ABC123",
                      "sys.boot_completed": "1"}
        self.features = features
        self.installed = {ADS, FEEDBACK, "com.netflix.ninja", "com.already.off",
                          SETUP, STOCK, NEW}
        self.disabled = {"com.already.off"}
        self.settings = {k: "1.0" for k in adb.SCALES}
        del self.settings["animator_duration_scale"]  # unset on some TVs
        self.home = STOCK_UI
        self.stock_wins = False  # stock outranks the chosen Home while enabled
        self.refuse = set()
        self.wifi_owner = "com.android.tv.settings"
        self.poison = None       # disabling this package causes the failure below
        self.failure = "crash"   # crash | reboot | home | stuck
        self.dead_after_reboot = False
        self.good_dns = {adb.ADGUARD_HOST}
        self.internet = True
        self.flaky = 0           # fail this many shell calls
        self.online = True
        self.pid = 100
        self.clock = 0
        self.changes = []

    def sick(self, kind):
        return self.poison in self.disabled and self.failure == kind

    def current_home(self):
        if self.sick("home") or not self.home:
            return ""
        if STOCK not in self.disabled:
            return STOCK_UI if self.stock_wins else self.home
        return NEW_UI

    def boot(self):
        self.props.pop(adb.MARKER, None)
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
        if w[0] == "ping":
            private = self.settings.get("private_dns_mode") == "hostname"
            works = self.internet and (not private or self.settings["private_dns_specifier"] in self.good_dns)
            return 0, "PING example.com (1.2.3.4) 56(84) bytes" if works else "ping: unknown host example.com"
        if w[0] == "pidof":
            if self.sick("crash"):
                self.pid += 1
            if self.sick("reboot"):
                self.boot()
            return 0, f"{self.pid}\n{self.props.get(adb.MARKER, '')}".strip()
        if w[0] == "getprop":
            if w[1] == "sys.boot_completed" and self.sick("stuck"):
                return 0, ""
            return 0, self.props.get(w[1], "")
        if w[0] == "setprop":
            self.props[w[1]] = w[2]
            return 0, ""
        if w[:3] == ["cmd", "package", "resolve-activity"]:
            found = self.current_home()
            return 0, "priority=0\n" + found if found else "No activity found"
        if w[:3] == ["cmd", "package", "query-activities"]:
            found = [c for c in (STOCK_UI, NEW_UI) if c.split("/")[0] in self.installed - self.disabled]
            return 0, f"{len(found)} activities found:\n" + "\n".join(
                f"  Activity #{i}:\n    priority=0\n    {c}" for i, c in enumerate(found))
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
        elif w[:3] == ["cmd", "package", "set-home-activity"]:
            self.home = w[5]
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
        for patch in (mock.patch.object(adb, "run", tv.run),
                      mock.patch.object(samsung, "info", lambda host: None),
                      mock.patch.object(adb, "STATE_DIR", self.state),
                      mock.patch("tvs.adb.time.sleep", tv.sleep),
                      mock.patch("tvs.adb.time.monotonic", lambda: tv.clock)):
            patch.start()
            self.addCleanup(patch.stop)
        self.original = (set(tv.disabled), dict(tv.settings), tv.current_home())
        return tv

    def cli(self, *args):
        out = io.StringIO()
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(out):
            code = tvclean.main([IP, *args])
        return code, out.getvalue()

    def assert_original(self, tv):
        self.assertEqual((tv.disabled, tv.settings, tv.current_home()), self.original)

    def test_detection(self):
        cases = [("Amazon", "feature:amazon.hardware.fire_tv\n" + LEANBACK, "insignia"),
                 ("Sony", LEANBACK, "sony"), ("TCL", LEANBACK, "android_tv")]
        for maker, features, expected in cases:
            with self.subTest(expected):
                self.use(FakeTV(maker, features))
                self.assertEqual(adb.detect(IP)[0], expected)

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

    def test_launcher_preview_changes_nothing(self):
        tv = self.use(FakeTV())
        self.assertEqual(self.cli("--launcher", NEW, "--disable-stock")[0], 0)
        self.assertEqual(tv.changes, [])

    def test_launcher_swap_keeps_stock_enabled(self):
        tv = self.use(FakeTV())
        self.assertEqual(self.cli("--launcher", NEW, "--apply")[0], 0)
        self.assertEqual(tv.current_home(), NEW_UI)
        self.assertNotIn(STOCK, tv.disabled)
        self.assertEqual(self.cli("--restore")[0], 0)
        self.assert_original(tv)

    def test_launcher_needs_stock_disabled(self):
        tv = self.use(FakeTV())
        tv.stock_wins = True
        code, out = self.cli("--launcher", NEW, "--apply")
        self.assertEqual(code, 1)
        self.assertIn("--disable-stock", out)
        self.assert_original(tv)
        self.assertEqual(self.cli("--launcher", NEW, "--apply", "--disable-stock")[0], 0)
        self.assertEqual(tv.current_home(), NEW_UI)
        disables = [c.split()[-1] for c in tv.changes if "disable-user" in c]
        self.assertEqual(disables, [SETUP, STOCK])
        self.assertEqual(self.cli("--restore")[0], 0)
        self.assert_original(tv)

    def test_failed_launcher_swap_is_undone(self):
        for problem in ("crash", "reboot", "home", "stuck", SETUP, STOCK):
            with self.subTest(problem):
                tv = self.use(FakeTV())
                if problem in (SETUP, STOCK):
                    tv.refuse = {problem}
                else:
                    tv.poison, tv.failure = STOCK, problem
                code, out = self.cli("--launcher", NEW, "--apply", "--disable-stock")
                self.assertEqual(code, 1)
                self.assertIn("healthy again", out)
                self.assert_original(tv)

    def test_launcher_refusals_change_nothing(self):
        def wifi(tv): tv.wifi_owner = SETUP
        def missing(tv): tv.installed.discard(NEW)
        def other_stock(tv): tv.installed.discard(STOCK)
        def fire(tv): tv.features = "feature:amazon.hardware.fire_tv"
        for problem in (wifi, missing, other_stock, fire):
            with self.subTest(problem.__name__):
                tv = self.use(FakeTV())
                problem(tv)
                self.assertEqual(self.cli("--launcher", NEW, "--apply", "--disable-stock")[0], 1)
                self.assertEqual(tv.changes, [])

    def test_clean_after_swap_restores_both(self):
        tv = self.use(FakeTV())
        self.cli("--launcher", NEW, "--apply", "--disable-stock")
        tv.poison = ADS
        code, out = self.cli("--apply")
        self.assertEqual(code, 1)
        self.assertIn("healthy again", out)
        self.assert_original(tv)

    def test_dns_set_and_restored(self):
        tv = self.use(FakeTV())
        self.assertEqual(self.cli("--dns")[0], 0)
        self.assertEqual(tv.changes, [])  # preview
        self.assertEqual(self.cli("--dns", "--apply")[0], 0)
        self.assertEqual(tv.settings["private_dns_specifier"], adb.ADGUARD_HOST)
        self.assertEqual(self.cli("--restore")[0], 0)
        self.assert_original(tv)

    def test_broken_dns_is_put_back_and_cleanup_kept(self):
        tv = self.use(FakeTV())
        self.cli("--dns", "dead.example.com", "--apply")
        self.assert_original(tv)
        self.assertEqual(list(self.state.iterdir()), [])
        self.cli("--apply")
        self.assertEqual(self.cli("--dns", "dead.example.com", "--apply")[0], 1)
        self.assertNotIn("private_dns_mode", tv.settings)
        self.assertIn(ADS, tv.disabled)
        self.assertEqual(self.cli("--check")[0], 0)
        self.cli("--restore")
        self.assert_original(tv)

    def test_dns_refusals_change_nothing(self):
        def offline(tv): tv.internet = False
        def old(tv): tv.props["ro.build.version.sdk"] = "26"
        def fire(tv): tv.features = "feature:amazon.hardware.fire_tv"
        def nothing(tv): pass
        for problem, server in ((offline, "a.example.com"), (old, "a.example.com"), (fire, "a.example.com"),
                                (nothing, "1.1.1.1"), (nothing, "a.b;reboot")):
            with self.subTest(problem.__name__, server=server):
                tv = self.use(FakeTV())
                problem(tv)
                self.assertEqual(self.cli("--dns", server, "--apply")[0], 1)
                self.assertEqual(tv.changes, [])

    def test_check_reports_what_an_update_undid(self):
        tv = self.use(FakeTV())
        self.assertEqual(self.cli("--check")[0], 1)  # nothing saved yet
        self.cli("--apply")
        self.cli("--dns", "--apply")
        self.cli("--launcher", NEW, "--apply")
        self.assertEqual(self.cli("--check")[0], 0)
        tv.disabled.discard(ADS)
        tv.settings["private_dns_mode"] = "off"
        tv.home = STOCK_UI
        tv.changes = []
        code, out = self.cli("--check")
        self.assertEqual(code, 1)
        for expected in (f"{ADS} is on again", "private_dns_mode is off", f"Home is {STOCK_UI}"):
            self.assertIn(expected, out)
        self.assertEqual(tv.changes, [])

    def test_unknown_home_blocks_apply(self):
        tv = self.use(FakeTV())
        tv.home = ""
        self.assertEqual(self.cli("--apply")[0], 1)
        self.assertEqual(tv.changes, [])

    def test_shipped_lists_load(self):
        for folder in tvclean.ADB_TVS:
            self.assertTrue(adb.load_packages([folder], optional=True))

    def test_bad_lists_rejected(self):
        for line in ("default com.android.systemui", "default a.b;reboot", "defualt com.x.y"):
            with self.subTest(line), tempfile.TemporaryDirectory() as folder:
                target = Path(folder) / "tvs" / "android_tv"
                target.mkdir(parents=True)
                (target / "packages.txt").write_text(line)
                with mock.patch.object(adb, "ROOT", Path(folder)):
                    with self.assertRaises(Stop):
                        adb.load_packages(["android_tv"])

    def serve_samsung(self, body):
        class Handler(http.server.BaseHTTPRequestHandler):
            def do_GET(self):
                self.send_response(200 if self.path == "/api/v2/" else 404)
                self.end_headers()
                self.wfile.write(body)

            def log_message(self, *args): pass
        server = http.server.HTTPServer(("127.0.0.1", 0), Handler)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        self.addCleanup(server.server_close)
        self.addCleanup(server.shutdown)
        return mock.patch.object(samsung, "SAMSUNG_PORT", server.server_port)

    def test_samsung_detection(self):
        tv = {"type": "Samsung SmartTV", "modelName": "QN90", "OS": "Tizen"}
        for body, expected in ((json.dumps({"device": tv}), tv), ("<html>", None), ("[]", None),
                               (json.dumps({"device": {"type": "other"}}), None)):
            with self.subTest(body), self.serve_samsung(body.encode()):
                self.assertEqual(samsung.info("127.0.0.1"), expected)

    def test_dns_lookup(self):
        cname = b"\xc0\x0c\0\5\0\1\0\0\0\1\0\4\1a\xc0\x0c"
        def a(address): return b"\xc0\x0c\0\1\0\1\0\0\0\1\0\4" + bytes(address)
        cases = [(0, [a([0, 0, 0, 0])], "blocked"), (3, [], "blocked"), (0, [], "no address"),
                 (0, [cname, a([1, 2, 3, 4])], "works")]
        for code, answers, expected in cases:
            with self.subTest(expected), socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sock:
                sock.bind(("127.0.0.1", 0))

                def answer():
                    query, sender = sock.recvfrom(512)
                    sock.sendto(query[:2] + bytes([0x81, 0x80 | code, 0, 1, 0, len(answers), 0, 0, 0, 0])
                                + query[12:] + b"".join(answers), sender)
                thread = threading.Thread(target=answer, daemon=True)
                thread.start()
                with mock.patch.object(samsung, "DNS_PORT", sock.getsockname()[1]):
                    self.assertEqual(samsung.lookup("127.0.0.1", "ads.example.com"), expected)
                thread.join()

    def samsung_cli(self, results, *args):
        tv = self.use(FakeTV())
        with mock.patch.object(samsung, "info", lambda host: {"modelName": "QN90"}), \
                mock.patch.object(samsung, "lookup", results):
            result = self.cli(*args)
        self.assertEqual(tv.changes, [])
        return result

    def test_samsung_steps_only_if_dns_is_good(self):
        def good(server, domain): return "blocked" if "ads" in domain or "acr" in domain or "adgrx" in domain else "works"
        code, out = self.samsung_cli(good)
        self.assertEqual(code, 0)
        self.assertIn("Enter manually > 94.140.14.14", out)
        for everything in ("works", "blocked"):  # blocks nothing, or breaks the store
            code, out = self.samsung_cli(lambda server, domain: everything)
            self.assertEqual(code, 1)
            self.assertNotIn("Enter manually", out)
        self.assertEqual(self.samsung_cli(good, "--dns", "a.example.com")[0], 1)
        for option in ("--apply", "--restore", "--check"):
            self.assertEqual(self.samsung_cli(good, option)[0], 1)

    def test_target_validation(self):
        self.assertEqual(tvclean.parse_target(IP), IP + ":5555")
        self.assertEqual(tvclean.parse_target(IP + ":40000"), IP + ":40000")
        for bad in ("tv.local", "1.2.3", IP + ":99999", IP + ";reboot"):
            with self.assertRaises(argparse.ArgumentTypeError):
                tvclean.parse_target(bad)


if __name__ == "__main__":
    unittest.main()
