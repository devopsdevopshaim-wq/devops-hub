// The camera between two shots. The pictures hang in a room (height 1, x right, y up); every move says where the next one hangs
// and how the camera flies to it. At k=0 and k=1 the picture fills the screen exactly, so a move starts and ends without a jump.
export const Z0 = 1.25;
const mul = (a, b) => [0, 1, 2].map((r) => [0, 1, 2].map((c) => a[r][0] * b[0][c] + a[r][1] * b[1][c] + a[r][2] * b[2][c]));
const rx = (a) => [[1, 0, 0], [0, Math.cos(a), -Math.sin(a)], [0, Math.sin(a), Math.cos(a)]], ry = (a) => [[Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]], rz = (a) => [[Math.cos(a), -Math.sin(a), 0], [Math.sin(a), Math.cos(a), 0], [0, 0, 1]];
const D = Math.PI / 180, pose = (yaw, pitch, roll = 0) => mul(ry(yaw * D), mul(rx(pitch * D), rz(roll * D))), col = (m, c) => [m[0][c], m[1][c], m[2][c]];
const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), flat = (m) => [...col(m, 0), ...col(m, 1), ...col(m, 2)];

/** at: centre of the next picture; turn: its yaw and pitch; via: how far the path bends; lean: extra pitch, roll and yaw on the way. w = width of the picture. */
const MOVES = {
  corner: (w) => ({ at: [w * .5 + .42, 0, w * .5 + .36], turn: [-78, 0], via: [-.1, .16, .34], lean: [-5, 7, 0] }),
  crane: (w) => ({ at: [w * .55, 1.5, -.75], turn: [-24, 10], via: [-.25, .35, .75], lean: [-13, -8, 9] }),
  flight: (w) => ({ at: [w * 1.3 + .45, .5, -1.5], turn: [-40, 0], via: [.1, .5, 1.25], lean: [-9, 16, 15] }),
  through: () => ({ at: [.12, .06, -2.3], turn: [-10, 0], via: [.12, -.04, .05], lean: [0, -13, -5], thru: 1 }),
  swoop: (w) => ({ at: [-(w * 1.15 + .4), -1.05, -.7], turn: [36, -8], via: [.35, .1, .8], lean: [9, -15, -8] }),
};
export const MOVE_NAMES = Object.keys(MOVES);
const ease = (k) => { k = Math.min(1, Math.max(0, k)); return k * k * k * (k * (k * 6 - 15) + 10); };
/** Uniforms of the move at k; dk is the time one frame is open, for motion blur. */
export function fly(name, k, w, dk) {
  const m = MOVES[name](w), B = pose(...m.turn), a = [0, 0, Z0], b = add(m.at, col(B, 2), Z0), mid = add(a.map((v, i) => (v + b[i]) / 2), m.via, 2);
  const cam = (q) => {
    const e = ease(q), s = Math.sin(Math.PI * e), pos = a.map((v, i) => (1 - e) * (1 - e) * v + 2 * e * (1 - e) * mid[i] + e * e * b[i]), r = ease(Math.min(1, e * 1.04));
    return [pos, mul(pose(m.turn[0] * r + m.lean[2] * s, m.turn[1] * r + m.lean[0] * s), rz(m.lean[1] * D * s))];
  };
  // seven places for the other pictures: where the camera looks on its way, above and below the line of flight, turned to it
  const [o] = cam(.5), pE = [], mE = []; for (let i = 0; i < 7; i++) { const r = cam(.12 + i * .125)[1], y = Math.atan2(col(r, 2)[0], col(r, 2)[2]) / D + [-13, 9, -4, 14, -9, 5, 12][i], p = [15, -15, 21, -20, 13, -13, 19][i], q = pose(y, p); pE.push(...add(o, col(q, 2), -(3.9 + (i % 3) * .7))); mE.push(...flat(q)); }
  const [c0, r0] = cam(k - dk / 2), [c1, r1] = cam(k + dk / 2);
  return { pB: m.at, mB: flat(B), c0, c1, r0: flat(r0), r1: flat(r1), thru: m.thru ? 1 : 0, pE, mE };
}
