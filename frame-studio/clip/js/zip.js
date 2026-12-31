// A plain (uncompressed) zip writer; the contents are photos, which do not shrink anyway.
const T = new Uint32Array(256).map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
const crc = (b) => { let c = ~0; for (let i = 0; i < b.length; i++) c = T[(c ^ b[i]) & 255] ^ (c >>> 8); return ~c >>> 0; };
export async function zip(files) {      // {name: Blob | string}
  const parts = [], dir = []; let at = 0, n = 0;
  for (const [name, body] of Object.entries(files)) {
    const data = new Uint8Array(await new Blob([body]).arrayBuffer()), nm = new TextEncoder().encode(name), c = crc(data);
    const head = (sig, extra) => { const v = new DataView(new ArrayBuffer(sig === 0x04034b50 ? 30 : 46)); let o = 0; const w2 = (x) => { v.setUint16(o, x, true); o += 2; }, w4 = (x) => { v.setUint32(o, x, true); o += 4; };
      w4(sig); if (extra) w2(20); w2(20); w2(0x800); w2(0); w2(0); w2(0x5a21); w4(c); w4(data.length); w4(data.length); w2(nm.length); w2(0); if (extra) { w2(0); w2(0); w2(0); w4(0); w4(at); } return v.buffer; };
    dir.push(head(0x02014b50, true), nm); const h = head(0x04034b50); parts.push(h, nm, data); at += h.byteLength + nm.length + data.length; n++;
  }
  const size = dir.reduce((s, x) => s + x.byteLength, 0), e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, n, true); e.setUint16(10, n, true); e.setUint32(12, size, true); e.setUint32(16, at, true);
  return new Blob([...parts, ...dir, e.buffer], { type: 'application/zip' });
}
