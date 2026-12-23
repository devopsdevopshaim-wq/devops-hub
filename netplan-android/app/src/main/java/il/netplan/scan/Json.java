package il.netplan.scan;

/** Just enough JSON writing for the page; kept free of Android classes so the scanner runs on any JVM. */
final class Json {
    private Json() { }

    static String str(String s) {
        StringBuilder b = new StringBuilder("\"");
        for (char c : (s == null ? "" : s).toCharArray()) {
            if (c == '"' || c == '\\') b.append('\\').append(c);
            else if (c < 0x20 || c == 0x2028 || c == 0x2029 || c == '<') b.append(String.format("\\u%04x", (int) c));
            else b.append(c);
        }
        return b.append('"').toString();
    }

    static void put(StringBuilder b, String key, String value) {
        b.append(str(key)).append(':').append(str(value)).append(',');
    }

    static String list(Iterable<String> items) {
        StringBuilder b = new StringBuilder("[");
        for (String s : items) b.append(b.length() > 1 ? "," : "").append(str(s));
        return b.append(']').toString();
    }
}
