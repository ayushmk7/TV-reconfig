"""Samsung (Tizen): check an ad-blocking DNS server, then print the steps for the TV."""
import ipaddress
import json
import secrets
import socket
import urllib.request
from pathlib import Path

from tvs import Stop

HERE = Path(__file__).resolve().parent
ADGUARD = "94.140.14.14"  # blocks ads by default, no account needed
DNS_PORT = 53
SAMSUNG_PORT = 8001


def info(host):
    """Device details from a Samsung TV's local API, or None if it is not one."""
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    try:
        with opener.open(f"http://{host}:{SAMSUNG_PORT}/api/v2/", timeout=3) as reply:
            device = json.loads(reply.read(65536))["device"]
        return device if "samsung" in str(device.get("type", "")).lower() else None
    except (OSError, ValueError, KeyError, TypeError, AttributeError):
        return None


def lookup(server, domain):
    """Ask one DNS server for a domain: 'blocked', 'works' or 'no address'."""
    query_id = secrets.token_bytes(2)
    question = b"".join(bytes([len(p)]) + p.encode() for p in domain.split(".")) + b"\0\0\1\0\1"
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sock:
        sock.settimeout(3)
        sock.connect((server, DNS_PORT))
        for attempt in range(3):  # UDP may drop packets
            try:
                sock.send(query_id + b"\1\0\0\1\0\0\0\0\0\0" + question)
                reply = sock.recv(4096)
                if reply[:2] == query_id:
                    break
            except OSError:
                pass
        else:
            raise Stop(f"DNS server {server} did not answer")
    code = reply[3] & 15
    if code == 3:  # NXDOMAIN, how some blockers answer
        return "blocked"
    if code:
        raise Stop(f"DNS server {server} returned error {code} for {domain}")
    addresses = []
    at = 12 + len(question)
    try:
        for _ in range(int.from_bytes(reply[6:8])):
            while reply[at] and reply[at] < 192:  # skip the name
                at += reply[at] + 1
            at += 2 if reply[at] else 1
            kind, size = reply[at:at + 2], int.from_bytes(reply[at + 8:at + 10])
            if kind == b"\0\1":
                addresses.append(reply[at + 10:at + 10 + size])
            at += 10 + size
    except IndexError:
        raise Stop(f"DNS server {server} sent a malformed reply")
    if not addresses:
        return "no address"
    return "blocked" if set(addresses) == {bytes(4)} else "works"


def check(device, server):
    print(f"Found Samsung: {device.get('modelName', 'unknown model')}, {device.get('OS', 'unknown OS')}\n")
    print(f"Checking DNS server {server} from this computer:")
    failed = 0
    for line in (HERE / "domains.txt").read_text().splitlines():
        entry, _, purpose = line.partition("#")
        if not entry.strip():
            continue
        action, domain = entry.split()
        result = lookup(server, domain)
        good = result == {"block": "blocked", "allow": "works"}[action]
        failed += not good
        print(f"  {'ok ' if good else 'BAD'}  {result:10}  {domain}  ({purpose.strip()})")
    if failed:
        print(f"\n{failed} not as wanted. Do not use this server on the TV as it is.")
        return 1
    print("\n" + (HERE / "steps.txt").read_text().format(dns=server))
    print("This tool changed nothing: no reliable way was found to set these remotely on Samsung.")
    return 0


def run(device, args):
    if args.apply or args.restore or args.check or args.launcher or args.optional:
        raise Stop("Samsung TVs cannot be changed remotely. Run again with only the IP "
                   "to get the steps, including how to undo them.")
    server = args.dns or ADGUARD
    try:
        ipaddress.IPv4Address(server)
    except ValueError:
        raise Stop(f"Samsung needs a DNS server's IPv4 address, not {server!r}.")
    return check(device, server)
