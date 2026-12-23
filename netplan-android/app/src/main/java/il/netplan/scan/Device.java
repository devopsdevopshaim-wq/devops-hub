package il.netplan.scan;

import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.TreeSet;

/** One live address and what we learned about it. Fields are filled by several threads: use synchronized. */
final class Device {
    final String ip;
    boolean self, gateway;
    String mac = "", dns = "", netbios = "", mdns = "", upnp = "", model = "", title = "", server = "";
    final Set<Integer> ports = new TreeSet<>();
    final Set<String> services = new TreeSet<>();
    final Set<String> evidence = new TreeSet<>();
    String type = "לא מזוהה", icon = "unknown", why = "";

    Device(String ip) { this.ip = ip; }

    synchronized String name() {
        for (String s : new String[] {upnp, mdns, netbios, dns}) if (!s.isEmpty()) return s;
        return "";
    }

    private static boolean has(String text, String... words) {
        for (String w : words) if (text.contains(w)) return true;
        return false;
    }

    private boolean open(int... list) {
        for (int p : list) if (ports.contains(p)) return true;
        return false;
    }

    private void set(String type, String icon, String why) { this.type = type; this.icon = icon; this.why = why; }

    /** Strongest sign first. Android hides MAC addresses, so there is no maker to rely on. */
    synchronized void classify() {
        String n = (name() + " " + dns + " " + netbios + " " + mdns).toLowerCase();
        String u = (upnp + " " + model + " " + server + " " + title).toLowerCase();
        String s = services.toString();
        if (self) set("הטלפון הזה", "phone", "המכשיר שממנו רצה הסריקה");
        else if (gateway) set("ראוטר", "router", "שער ברירת המחדל של הרשת");
        else if (open(9100, 631, 515) || has(s, "_ipp", "_printer", "_pdl-datastream")) set("מדפסת", "printer", "שירותי הדפסה");
        else if (open(37777, 34567) || has(u, "hikvision", "dahua", "nvr", "dvr", "ip camera", "webcam")) set("מצלמה / מקליט", "camera", "ממשק או פורט של מצלמות");
        else if (open(8008, 8009) || has(s, "_googlecast")) set("טלוויזיה / סטרימר", "tv", "Google Cast");
        else if (has(u, "mediarenderer", "webos", "bravia", "roku", "samsung tv", "smart tv")) set("טלוויזיה / סטרימר", "tv", "מכשיר מדיה (UPnP)");
        else if (has(s, "_sonos", "_spotify-connect")) set("רמקול חכם", "speaker", "שירות שמע");
        else if (open(554)) set("מצלמה / מקליט", "camera", "שידור וידאו (554)");
        else if (open(62078) || has(n, "iphone", "ipad", "android", "galaxy", "pixel", "redmi", "oneplus")) set("טלפון / טאבלט", "phone", "שם או פורט של טלפון");
        else if (has(n + u, "synology", "diskstation", "qnap")) set("שרת קבצים (NAS)", "server", "שם או ממשק של NAS");
        else if (has(n, "macbook", "imac", "mac-mini") || open(548)) set("מחשב Mac", "pc", "שם או שיתוף של Apple");
        else if (open(1883, 8123) || has(s, "_hap", "_matter", "_hue", "_shelly", "_esphomelib")) set("מכשיר חכם", "iot", "שירות בית חכם");
        else if (has(s, "_airplay")) set("טלוויזיה / סטרימר", "tv", "AirPlay");
        else if (open(135, 139, 445, 3389, 5357) || !netbios.isEmpty()) set("מחשב Windows", "pc", "שירותי Windows");
        else if (open(22)) set("מחשב / שרת Linux", "pc", "SSH פתוח");
        else if (open(80, 443, 8080)) set("מכשיר עם ממשק Web", "web", "ממשק ניהול בדפדפן");
    }

    synchronized List<String> risks() {
        List<String> r = new ArrayList<>();
        if (open(23)) r.add("Telnet פתוח: סיסמאות עוברות בטקסט גלוי. כדאי לכבות.");
        if (open(21)) r.add("FTP פתוח: העברת קבצים ללא הצפנה.");
        if (open(5900)) r.add("VNC פתוח: שליטה מרחוק על המסך. לוודא סיסמה חזקה.");
        if (open(3389)) r.add("שולחן עבודה מרוחק (RDP) פתוח: יעד נפוץ להתקפות.");
        if (open(1883)) r.add("MQTT ללא הצפנה פתוח.");
        return r;
    }

    synchronized String json() {
        StringBuilder b = new StringBuilder("{");
        Json.put(b, "ip", ip); Json.put(b, "name", name()); Json.put(b, "type", type); Json.put(b, "icon", icon);
        Json.put(b, "why", why); Json.put(b, "mac", mac); Json.put(b, "model", model); Json.put(b, "title", title);
        Json.put(b, "dns", dns);
        b.append("\"self\":").append(self).append(",\"gateway\":").append(gateway);
        b.append(",\"ports\":").append(ports);
        b.append(",\"services\":").append(Json.list(services)).append(",\"evidence\":").append(Json.list(evidence));
        b.append(",\"risks\":").append(Json.list(risks()));
        return b.append('}').toString();
    }
}
