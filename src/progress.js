// Saved progress: what a pupil has done, merged so that nothing is ever lost when two devices or a bad connection are involved.
// The rules live in public/js/engine.js and run on the device and here, so they cannot drift apart.
// One difference: `used` (phrases a teacher saw in a pupil's writing) belongs to the server. A device can never set it.

import E from '../public/js/engine.js';

export const LEVELS = Array.from({ length: 31 }, (_, i) => i + 1);

export function fresh() {
  const f = E.freshProgress();
  delete f.mute; delete f.calm;
  return f;
}
const own = (raw, used) => ({ ...(raw && typeof raw === 'object' ? raw : {}), used: used || {} });

// `used` is a { itemId: 1 } map read from the writing_spots table.
export function sanitize(raw, used) { return E.sanitizeProgress(own(raw, used)); }
export function merge(a, b, used) { return E.mergeProgress(own(a, used), own(b, used)); }
