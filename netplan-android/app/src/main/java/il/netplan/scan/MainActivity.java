package il.netplan.scan;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.ConnectivityManager;
import android.net.LinkAddress;
import android.net.LinkProperties;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.NetworkRequest;
import android.net.RouteInfo;
import android.net.Uri;
import android.os.Bundle;
import android.util.Log;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.net.Inet4Address;
import java.util.ArrayList;
import java.util.List;

/** One screen: a bundled page (assets/index.html) that shows what Scanner finds on the connected Wi-Fi. */
public class MainActivity extends Activity {
    private static final String TAG = "NetPlan";
    private WebView web;
    private ConnectivityManager cm;
    private ConnectivityManager.NetworkCallback watcher;
    private final Object lock = new Object();
    private Network network;
    private String net = "", kind = "", dns = "";
    private Scanner scanner;
    private boolean running;
    private long finished;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        web = new WebView(this);
        web.setBackgroundColor(0xFF0E1620);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setAllowContentAccess(false);
        web.getSettings().setTextZoom(Math.round(100 * getResources().getConfiguration().fontScale));
        // the bridge is for our own page only: nothing else may ever load in this view
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return true; }
        });
        web.addJavascriptInterface(new Bridge(), "Native");
        web.loadUrl("file:///android_asset/index.html");
        setContentView(web);

        cm = getSystemService(ConnectivityManager.class);
        watcher = new ConnectivityManager.NetworkCallback() {
            @Override public void onLinkPropertiesChanged(Network n, LinkProperties p) { connected(n, p); }
            @Override public void onLost(Network n) { lost(n); }
        };
        cm.registerNetworkCallback(new NetworkRequest.Builder()
            .addTransportType(NetworkCapabilities.TRANSPORT_WIFI).addTransportType(NetworkCapabilities.TRANSPORT_ETHERNET)
            .removeCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET).build(), watcher);
    }

    @Override protected void onDestroy() {
        cm.unregisterNetworkCallback(watcher);
        synchronized (lock) { if (scanner != null) scanner.cancel(); }
        cm.bindProcessToNetwork(null);
        web.destroy();
        super.onDestroy();
    }

    private void connected(Network n, LinkProperties p) {
        LinkAddress addr = null;
        for (LinkAddress a : p.getLinkAddresses())
            if (a.getAddress() instanceof Inet4Address && !a.getAddress().isLinkLocalAddress()) { addr = a; break; }
        if (addr == null) return;
        String gateway = "";
        for (RouteInfo r : p.getRoutes())
            if (r.isDefaultRoute() && r.getGateway() instanceof Inet4Address) gateway = r.getGateway().getHostAddress();
        List<String> servers = new ArrayList<>();
        for (java.net.InetAddress s : p.getDnsServers()) servers.add(s.getHostAddress());
        NetworkCapabilities c = cm.getNetworkCapabilities(n);
        Scanner next = new Scanner(addr.getAddress().getHostAddress(), addr.getPrefixLength(), gateway);
        synchronized (lock) {
            dns = String.join(", ", servers);
            String id = n + "|" + next.ip + "/" + next.prefix + "|" + gateway;
            if (id.equals(net)) return; // some other detail of the same connection changed
            net = id;
            network = n;
            kind = c != null && c.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET) ? "כבל" : "Wi-Fi";
            if (scanner != null) scanner.cancel();
            start(next);
        }
    }

    private void lost(Network n) {
        synchronized (lock) {
            if (!n.equals(network)) return;
            network = null;
            net = "";
            if (scanner != null) scanner.cancel();
            scanner = null;
            running = false;
        }
        cm.bindProcessToNetwork(null);
    }

    /** Call with the lock held. */
    private void start(Scanner s) {
        // without this Android may send the probes over mobile data when the Wi-Fi has no internet
        cm.bindProcessToNetwork(network);
        scanner = s;
        running = true;
        keepAwake(true);
        new Thread(() -> {
            try {
                s.run();
            } catch (RuntimeException e) {
                Log.e(TAG, "scan failed", e);
            }
            synchronized (lock) {
                if (scanner != s) return;
                running = false;
                finished = System.currentTimeMillis();
            }
            keepAwake(false);
            StringBuilder ips = new StringBuilder();
            for (Device d : s.devices()) ips.append(' ').append(d.ip).append(d.ports);
            Log.i(TAG, "scan finished on " + s.network() + ":" + ips);
        }, "scan").start();
    }

    private void keepAwake(boolean on) {
        runOnUiThread(() -> {
            if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        });
    }

    private void open(Intent i) {
        runOnUiThread(() -> { try { startActivity(i); } catch (ActivityNotFoundException e) { Log.w(TAG, "no app for " + i.getAction()); } });
    }

    private final class Bridge {
        @JavascriptInterface public String state() {
            synchronized (lock) {
                Scanner s = scanner;
                if (s == null) return "{\"connected\":false}";
                StringBuilder b = new StringBuilder("{\"connected\":true,");
                Json.put(b, "kind", kind); Json.put(b, "ip", s.ip); Json.put(b, "network", s.network());
                Json.put(b, "gateway", s.gateway); Json.put(b, "dns", dns); Json.put(b, "step", s.step);
                b.append("\"partial\":").append(s.partial).append(",\"running\":").append(running)
                    .append(",\"pct\":").append(s.pct).append(",\"finished\":").append(running ? 0 : finished).append(",\"devices\":[");
                String sep = "";
                for (Device d : s.devices()) { b.append(sep).append(d.json()); sep = ","; }
                return b.append("]}").toString();
            }
        }

        @JavascriptInterface public void scan() {
            synchronized (lock) {
                if (running || scanner == null) return;
                int prefix = scanner.partial ? 0 : scanner.prefix;
                start(new Scanner(scanner.ip, prefix, scanner.gateway));
            }
        }

        @JavascriptInterface public void openWeb(String ip, int port) {
            if (!ip.matches("\\d{1,3}(\\.\\d{1,3}){3}") || port < 1 || port > 65535) return;
            open(new Intent(Intent.ACTION_VIEW, Uri.parse((port == 443 || port == 8443 ? "https" : "http") + "://" + ip + ":" + port + "/")));
        }

        @JavascriptInterface public void wifiSettings() { open(new Intent(android.provider.Settings.ACTION_WIFI_SETTINGS)); }

        @JavascriptInterface public void share(String text) {
            open(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text), null));
        }
    }
}
