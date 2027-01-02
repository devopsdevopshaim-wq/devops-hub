/* חרט — חישובי CNC ברקע, כדי שהממשק לא ייתקע בזמן חישוב מסלול או סימולציה. */
import '../vendor/clipper/clipper.js';
import * as C from './cam.js';

self.onmessage = (e) => {
  const { id, type, tris, opts } = e.data;
  try {
    let res;
    if (type === 'mill') res = C.planMill(tris, opts);
    else if (type === 'cut2d') res = C.plan2D(tris, opts);
    else if (type === 'lathe') res = C.planLathe(tris, opts);
    else if (type === 'sim') {
      const r = C.simulate(opts.res, tris, opts.sim);
      const transfer = [r.H.buffer, r.part.buffer, ...r.snaps.map((s) => s.H.buffer)];
      self.postMessage({ id, res: r }, transfer);
      return;
    }
    self.postMessage({ id, res });
  } catch (err) {
    self.postMessage({ id, error: String(err && err.message || err) });
  }
};
