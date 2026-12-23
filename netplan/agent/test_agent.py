"""Tests for multi-connection scanning. Run: python3 -m unittest test_agent (from this folder)."""
import os
import tempfile
import unittest
from unittest import mock

from netplan_core import discovery, sysinfo
from netplan_core.store import Store

GW = "AA:BB:CC:00:00:01"


def lan(name, ip, prefix=24, kind="ethernet"):
    net = str(sysinfo.util.network_of(ip, prefix))
    return {"iface": {"name": name, "kind": kind}, "ip": ip, "prefix": prefix, "network": net, "gateway": ""}


class PlanScans(unittest.TestCase):
    def test_two_networks_are_both_scanned(self):
        self.assertEqual(discovery.plan_scans([lan("eth", "10.0.1.5"), lan("wlan", "10.0.2.5")]), ["", ""])

    def test_same_network_is_scanned_once(self):
        self.assertEqual(discovery.plan_scans([lan("eth", "10.0.1.5"), lan("wlan", "10.0.1.6")]), ["", "eth"])
        # large network: each side would pick a different /24 of the same subnet
        self.assertEqual(discovery.plan_scans([lan("eth", "10.0.1.5", 16), lan("wlan", "10.0.9.6", 16)]), ["", "eth"])

    def test_custom_range_applies_to_main_only(self):
        lans = [lan("eth", "10.0.1.5"), lan("wlan", "10.0.2.5")]
        self.assertEqual(discovery.plan_scans(lans, "10.0.1.10-20"), ["", ""])
        self.assertEqual(discovery.plan_scans(lans, "10.0.2.0/24"), ["", "eth"])


class Networks(unittest.TestCase):
    def test_one_router_serving_two_live_subnets(self):
        with tempfile.TemporaryDirectory() as d:
            s = Store(os.path.join(d, "t.db"))
            a, b = lan("eth", "10.0.1.5"), lan("wlan", "10.0.2.5", kind="wifi")
            wifi = s.network(b, GW)["id"]                         # Wi-Fi alone first
            cable = s.network(a, GW, [b["network"]])["id"]        # then the cable joins
            self.assertNotEqual(wifi, cable)
            self.assertEqual(s.network(b, GW, [a["network"]])["id"], wifi)
            self.assertEqual(s.network(a, GW)["id"], cable)       # each one alone keeps its record
            self.assertEqual(s.network(b, GW)["id"], wifi)
            s.db.close()


class WindowsLight(unittest.TestCase):
    """The link watcher must see live state, not the cached adapter list."""

    def snap(self, up, ips, cached_status, present=True):
        cached = {"adapters": [{"Name": "Ethernet", "ifIndex": 5, "Status": cached_status, "HardwareInterface": True}],
                  "cfg": [{"InterfaceIndex": 5, "IPAddress": ["10.0.0.9"], "IPSubnet": ["255.255.255.0"]}]}
        ifs = {"Ethernet": {"name": "Ethernet", "is_up": up, "mac": "", "ipv6": [], "speed": 0, "duplex": "", "mtu": 0,
                            "ipv4": [{"ip": i, "netmask": "255.255.255.0", "prefix": 24} for i in ips]}} if present else {}
        with mock.patch.multiple(sysinfo, IS_WIN=True, IS_LINUX=False, IS_MAC=False, psutil=object(),
                                 _psutil_interfaces=lambda: ifs, _win_cache={"t": 0, "data": cached},
                                 _win_names={"Ethernet"}):
            return sysinfo.snapshot(light=True)["interfaces"][0]

    def test_cable_plugged(self):
        d = self.snap(True, ["10.0.0.5"], "Disconnected")
        self.assertTrue(d["is_up"])
        self.assertEqual(d["ipv4"][0]["ip"], "10.0.0.5")

    def test_cable_unplugged(self):
        d = self.snap(False, [], "Up")
        self.assertFalse(d["is_up"])
        self.assertEqual(d["ipv4"], [])

    def test_adapter_removed(self):
        self.assertFalse(self.snap(False, [], "Up", present=False)["is_up"])


if __name__ == "__main__":
    unittest.main()
