package il.netplan.scan;

import java.io.ByteArrayOutputStream;
import java.util.ArrayList;
import java.util.List;

/** Small DNS message builder/reader for mDNS. Input comes from the network, so every read is bounds-checked. */
final class Dns {
    static final int PTR = 12, A = 1;

    static final class Record { String name, target; int type; }

    private Dns() { }

    static byte[] query(List<String> names) {
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        o.write(0); o.write(1); o.write(0); o.write(0);
        o.write(0); o.write(names.size());
        for (int i = 0; i < 6; i++) o.write(0);
        for (String n : names) {
            for (String label : n.split("\\.")) {
                byte[] b = label.getBytes(java.nio.charset.StandardCharsets.UTF_8);
                o.write(b.length); o.write(b, 0, b.length);
            }
            o.write(0);
            o.write(0); o.write(PTR);
            o.write(0x80); o.write(1); // please answer directly to us
        }
        return o.toByteArray();
    }

    static List<Record> read(byte[] d, int len) {
        List<Record> out = new ArrayList<>();
        try {
            int[] pos = {12};
            int q = u16(d, 4), rr = u16(d, 6) + u16(d, 8) + u16(d, 10);
            for (int i = 0; i < q; i++) { name(d, len, pos); pos[0] += 4; }
            for (int i = 0; i < rr && pos[0] < len; i++) {
                Record r = new Record();
                r.name = name(d, len, pos);
                r.type = u16(d, pos[0]);
                int size = u16(d, pos[0] + 8);
                pos[0] += 10;
                int next = pos[0] + size;
                if (next > len) break;
                if (r.type == PTR) r.target = name(d, len, new int[] {pos[0]});
                out.add(r);
                pos[0] = next;
            }
        } catch (ArrayIndexOutOfBoundsException e) {
            // truncated or malformed: keep what was readable
        }
        return out;
    }

    private static int u16(byte[] d, int i) { return (d[i] & 255) << 8 | d[i + 1] & 255; }

    private static String name(byte[] d, int len, int[] pos) {
        StringBuilder b = new StringBuilder();
        int p = pos[0], jumps = 0;
        boolean jumped = false;
        while (p < len) {
            int n = d[p] & 255;
            if (n == 0) { p++; break; }
            if ((n & 0xC0) == 0xC0) {
                if (!jumped) pos[0] = p + 2;
                jumped = true;
                if (++jumps > 20) break;
                p = (n & 0x3F) << 8 | d[p + 1] & 255;
                continue;
            }
            if (p + 1 + n > len) throw new ArrayIndexOutOfBoundsException();
            if (b.length() > 0) b.append('.');
            b.append(new String(d, p + 1, n, java.nio.charset.StandardCharsets.UTF_8));
            p += n + 1;
        }
        if (!jumped) pos[0] = p;
        return b.toString();
    }
}
