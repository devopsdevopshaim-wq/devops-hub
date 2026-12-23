package il.netplan.scan;

import java.io.BufferedReader;
import java.io.FileReader;
import java.io.IOException;
import java.io.InputStream;
import java.net.ConnectException;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Finds the live addresses of one local network. Plain Java: no root, no location permission.
 * ping + TCP knock -> mDNS / SSDP / NetBIOS -> ports, names and web titles.
 */
final class Scanner {
    private static final int[] KNOCK = {80, 443, 445, 22, 62078, 8080, 139, 53};
    static final int[] PORTS = {21, 22, 23, 53, 80, 135, 139, 443, 445, 515, 548, 554, 631, 1883, 3389, 5000, 5001, 5357,
        5900, 7000, 8008, 8009, 8080, 8123, 8443, 9100, 34567, 37777, 62078};
    private static final List<String> SERVICES = Arrays.asList("_services._dns-sd._udp.local", "_googlecast._tcp.local",
        "_ipp._tcp.local", "_printer._tcp.local", "_airplay._tcp.local", "_hap._tcp.local", "_workstation._tcp.local",
        "_smb._tcp.local", "_spotify-connect._tcp.local", "_sonos._tcp.local", "_http._tcp.local", "_matter._tcp.local");

    final String ip, gateway;
    final int prefix;
    final List<String> hosts;
    final boolean partial;
    private final Map<String, Device> found = new ConcurrentHashMap<>();
    private volatile boolean stop;
    volatile int pct;
    volatile String step = "";

    Scanner(String ip, int prefix, String gateway) {
        this.ip = ip;
        this.gateway = gateway == null ? "" : gateway;
        // same rule as the desktop agent: beyond /22 only the /24 around us
        this.partial = prefix < 22;
        this.prefix = partial ? 24 : prefix;
        this.hosts = hosts(ip, this.prefix);
    }

    static int toInt(String ip) {
        int v = 0;
        for (String p : ip.split("\\.")) v = v << 8 | Integer.parseInt(p);
        return v;
    }

    static String toIp(int v) { return (v >>> 24) + "." + (v >>> 16 & 255) + "." + (v >>> 8 & 255) + "." + (v & 255); }

    static List<String> hosts(String ip, int prefix) {
        List<String> out = new ArrayList<>();
        if (prefix >= 31) { out.add(ip); return out; }
        int size = 1 << 32 - prefix, base = toInt(ip) & -size;
        for (int i = 1; i < size - 1; i++) out.add(toIp(base + i));
        return out;
    }

    String network() { return toIp(toInt(ip) & (prefix == 0 ? 0 : -1 << 32 - prefix)) + "/" + prefix; }

    void cancel() { stop = true; }

    List<Device> devices() {
        List<Device> l = new ArrayList<>(found.values());
        l.sort((a, b) -> Long.compare(toInt(a.ip) & 0xffffffffL, toInt(b.ip) & 0xffffffffL));
        return l;
    }

    private Device mark(String host, String evidence) {
        Device d = found.get(host);
        if (d == null) {
            Device fresh = new Device(host);
            fresh.gateway = host.equals(gateway);
            fresh.self = host.equals(ip);
            Device old = found.putIfAbsent(host, fresh);
            d = old == null ? fresh : old;
        }
        synchronized (d) { d.evidence.add(evidence); d.classify(); }
        return d;
    }

    void run() {
        ExecutorService pool = Executors.newFixedThreadPool(96);
        try {
            mark(ip, "self");
            step = "מחפש כתובות חיות";
            Future<?> mdns = pool.submit(this::mdns);
            Future<?> ssdp = pool.submit(this::ssdp);
            each(pool, hosts, 2, 55, this::alive);
            finish(mdns); finish(ssdp);
            readArp();
            step = "מזהה את המכשירים";
            List<Callable<Void>> jobs = new ArrayList<>();
            for (Device d : devices()) {
                if (d.self) continue;
                for (int p : PORTS) jobs.add(() -> { if (tcp(d.ip, p, 900) > 0) synchronized (d) { d.ports.add(p); } return null; });
                jobs.add(() -> { netbios(d); return null; });
                jobs.add(() -> { reverse(d); return null; });
            }
            all(pool, jobs, 58, 90);
            each(pool, devices(), 90, 99, this::web);
            for (Device d : devices()) d.classify();
        } finally {
            pool.shutdownNow();
            pct = 100;
            step = "";
        }
    }

    // ------------------------------------------------------------ thread helpers
    private interface Work<T> { void on(T item); }

    private <T> void each(ExecutorService pool, Collection<T> items, int from, int to, Work<T> w) {
        List<Callable<Void>> jobs = new ArrayList<>();
        for (T t : items) jobs.add(() -> { w.on(t); return null; });
        all(pool, jobs, from, to);
    }

    private void all(ExecutorService pool, List<Callable<Void>> jobs, int from, int to) {
        AtomicInteger done = new AtomicInteger();
        List<Future<?>> fs = new ArrayList<>();
        for (Callable<Void> j : jobs) fs.add(pool.submit(() -> {
            if (!stop) j.call();
            pct = Math.max(pct, from + (to - from) * done.incrementAndGet() / jobs.size());
            return null;
        }));
        for (Future<?> f : fs) finish(f);
        pct = Math.max(pct, to);
    }

    private static void finish(Future<?> f) {
        try { f.get(30, TimeUnit.SECONDS); } catch (InterruptedException e) { Thread.currentThread().interrupt(); } catch (Exception e) { f.cancel(true); }
    }

    // ------------------------------------------------------------ is it alive
    private void alive(String host) {
        if (host.equals(ip)) return;
        try {
            if (InetAddress.getByName(host).isReachable(1200)) { mark(host, "ping"); return; }
        } catch (IOException e) { /* no answer */ }
        for (int p : KNOCK) {
            if (stop) return;
            if (tcp(host, p, 350) >= 0) { mark(host, "tcp"); return; }
        }
    }

    /** 1 open, 0 refused (the device is there, the port is closed), -1 nothing. */
    static int tcp(String host, int port, int timeout) {
        try (Socket s = new Socket()) {
            s.connect(new InetSocketAddress(host, port), timeout);
            return 1;
        } catch (ConnectException e) {
            String m = String.valueOf(e.getMessage()) + e.getCause();
            return m.contains("refused") ? 0 : -1;
        } catch (IOException e) {
            return -1;
        }
    }

    /** Android 10 and later hide this table from apps; older phones still give MAC addresses. */
    private void readArp() {
        try (BufferedReader r = new BufferedReader(new FileReader("/proc/net/arp"))) {
            r.readLine();
            for (String line; (line = r.readLine()) != null;) {
                String[] c = line.trim().split("\\s+");
                if (c.length < 4 || !hosts.contains(c[0]) || c[3].equals("00:00:00:00:00:00")) continue;
                Device d = mark(c[0], "arp");
                synchronized (d) { d.mac = c[3].toUpperCase(); }
            }
        } catch (IOException e) { /* hidden */ }
    }

    // ------------------------------------------------------------ who is it
    private interface Reply { void on(String from, byte[] data, int len); }

    /** Sends from our own port, so answers come straight back and no multicast permission is needed. */
    private void ask(String group, int port, List<byte[]> packets, int listenMs, Reply reply) {
        try (DatagramSocket s = new DatagramSocket(new InetSocketAddress(InetAddress.getByName(ip), 0))) {
            for (int round = 0; round < 2; round++) {
                for (byte[] p : packets) s.send(new DatagramPacket(p, p.length, InetAddress.getByName(group), port));
                long end = System.nanoTime() + listenMs * 500000L;
                byte[] buf = new byte[9000];
                while (!stop) {
                    int left = (int) ((end - System.nanoTime()) / 1000000);
                    if (left <= 0) break;
                    s.setSoTimeout(left);
                    DatagramPacket r = new DatagramPacket(buf, buf.length);
                    try { s.receive(r); } catch (IOException e) { break; }
                    String from = r.getAddress().getHostAddress();
                    if (hosts.contains(from)) reply.on(from, buf, r.getLength());
                }
            }
        } catch (IOException e) { /* the network blocks it: the other methods still work */ }
    }

    private void mdns() {
        ask("224.0.0.251", 5353, Arrays.asList(Dns.query(SERVICES)), 4000, (from, data, len) -> {
            Device d = mark(from, "mdns");
            synchronized (d) {
                for (Dns.Record r : Dns.read(data, len)) {
                    if (r.type == Dns.A && r.name.endsWith(".local")) d.mdns = clean(r.name.substring(0, r.name.length() - 6));
                    if (r.type != Dns.PTR || r.target == null) continue;
                    String svc = r.name.startsWith("_services.") ? r.target : r.name;
                    if (svc.startsWith("_")) d.services.add(clean(svc.split("\\.")[0]));
                    int cut = r.target.indexOf("._");
                    if (cut > 0 && !r.target.startsWith("_") && d.mdns.isEmpty()) d.mdns = clean(r.target.substring(0, cut));
                }
                d.classify();
            }
        });
    }

    private void ssdp() {
        byte[] q = ("M-SEARCH * HTTP/1.1\r\nHOST: 239.255.255.250:1900\r\nMAN: \"ssdp:discover\"\r\nMX: 1\r\nST: ssdp:all\r\n\r\n")
            .getBytes(StandardCharsets.US_ASCII);
        Map<String, String> locations = new ConcurrentHashMap<>();
        ask("239.255.255.250", 1900, Arrays.asList(q), 4000, (from, data, len) -> {
            mark(from, "upnp");
            String loc = find(new String(data, 0, len, StandardCharsets.UTF_8), "(?im)^location:\\s*(\\S+)");
            if (!loc.isEmpty()) locations.putIfAbsent(from, loc);
        });
        for (Map.Entry<String, String> e : locations.entrySet()) {
            try {
                URI u = URI.create(e.getValue());
                // a device may only point us at itself
                if (!"http".equals(u.getScheme()) || !e.getKey().equals(u.getHost())) continue;
                String path = (u.getRawPath() == null || u.getRawPath().isEmpty() ? "/" : u.getRawPath()) + (u.getRawQuery() == null ? "" : "?" + u.getRawQuery());
                String xml = http(e.getKey(), u.getPort() < 0 ? 80 : u.getPort(), path);
                Device d = mark(e.getKey(), "upnp");
                synchronized (d) {
                    d.upnp = clean(find(xml, "(?is)<friendlyName>(.*?)</friendlyName>"));
                    d.model = clean(find(xml, "(?is)<manufacturer>(.*?)</manufacturer>") + " " + find(xml, "(?is)<modelName>(.*?)</modelName>"));
                    if (xml.contains("MediaRenderer")) d.server = "mediarenderer";
                    d.classify();
                }
            } catch (IllegalArgumentException ex) { /* bad address */ }
        }
    }

    private void netbios(Device d) {
        byte[] q = new byte[50];
        q[1] = 1; q[5] = 1; q[12] = 32; q[13] = 'C'; q[14] = 'K';
        Arrays.fill(q, 15, 45, (byte) 'A');
        q[47] = 0x21; q[49] = 1;
        try (DatagramSocket s = new DatagramSocket()) {
            s.setSoTimeout(900);
            s.send(new DatagramPacket(q, q.length, InetAddress.getByName(d.ip), 137));
            byte[] b = new byte[1024];
            DatagramPacket r = new DatagramPacket(b, b.length);
            s.receive(r);
            for (int i = 0, n = b[56] & 255; i < n && 57 + i * 18 + 18 <= r.getLength(); i++) {
                int at = 57 + i * 18;
                if (b[at + 15] == 0 && (b[at + 16] & 0x80) == 0) {
                    synchronized (d) { d.netbios = clean(new String(b, at, 15, StandardCharsets.ISO_8859_1)); }
                    return;
                }
            }
        } catch (IOException e) { /* not a Windows machine */ }
    }

    private void reverse(Device d) {
        try {
            String n = InetAddress.getByName(d.ip).getCanonicalHostName();
            if (!n.equals(d.ip)) synchronized (d) { d.dns = clean(n.split("\\.")[0]); }
        } catch (IOException e) { /* no name */ }
    }

    private void web(Device d) {
        int port = 0;
        synchronized (d) { for (int p : new int[] {80, 8080, 5000}) if (port == 0 && d.ports.contains(p)) port = p; }
        if (port == 0) return;
        String page = http(d.ip, port, "/");
        synchronized (d) {
            d.title = clean(find(page, "(?is)<title[^>]*>(.*?)</title>"));
            if (d.server.isEmpty()) d.server = clean(find(page, "(?im)^server:\\s*(.+)$"));
        }
    }

    /** One plain request, headers and body as text, at most 64 KB and 4 seconds; redirects are not followed. */
    private static String http(String host, int port, String path) {
        StringBuilder out = new StringBuilder();
        try (Socket s = new Socket()) {
            s.connect(new InetSocketAddress(host, port), 1200);
            s.setSoTimeout(1500);
            s.getOutputStream().write(("GET " + path + " HTTP/1.0\r\nHost: " + host + "\r\nUser-Agent: NetPlan\r\nConnection: close\r\n\r\n")
                .getBytes(StandardCharsets.US_ASCII));
            InputStream in = s.getInputStream();
            byte[] b = new byte[4096];
            long end = System.nanoTime() + 4000000000L;
            for (int n; out.length() < 65536 && System.nanoTime() < end && (n = in.read(b)) > 0;) out.append(new String(b, 0, n, StandardCharsets.UTF_8));
        } catch (IOException e) { /* keep what arrived */ }
        return out.toString();
    }

    private static String find(String text, String regex) {
        Matcher m = Pattern.compile(regex).matcher(text);
        return m.find() ? m.group(1) : "";
    }

    static String clean(String s) {
        s = s.replaceAll("[\\p{Cntrl}\\u200e\\u200f\\u202a-\\u202e\\u2066-\\u2069]", " ").replaceAll("\\s+", " ").trim()
            .replace("&lt;", "<").replace("&gt;", ">").replace("&amp;", "&").replace("&quot;", "\"").replace("&#39;", "'");
        return s.length() > 60 ? s.substring(0, 60) : s;
    }
}
