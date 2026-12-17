// Smaller numbers run first. Only pending jobs can be reordered.
export const priority = { current: 0, neighbor: 1, opponent: 2, distant: 3 };

function pool(limit) {
  const waiting = new Set();
  let active = 0;
  function pump() {
    while (active < limit && waiting.size) {
      let next;
      for (const job of waiting) {
        if (!next || job.entry.rank < next.entry.rank) next = job;
      }
      waiting.delete(next);
      next.entry.stop = null;
      active++;
      next.run().then(next.resolve, next.reject).finally(() => {
        active--;
        pump();
      });
    }
  }
  return (entry, run) => new Promise((resolve, reject) => {
    const job = { entry, run, resolve, reject };
    waiting.add(job);
    entry.stop = () => {
      waiting.delete(job);
      resolve();
    };
    pump();
  });
}

const download = pool(6);
const decode = pool(2);
const entries = new WeakMap();

function startDownload(entry, img, path) {
  return new Promise((resolve, reject) => {
    function finish(error) {
      img.onload = img.onerror = entry.stop = null;
      if (error) reject(error);
      else resolve();
    }
    entry.stop = () => finish();
    img.onload = () => finish();
    img.onerror = () => finish(new Error('Image failed: ' + path));
    img.decoding = 'async';
    img.src = path;
  });
}

// A picker card and the VS/results renderer can own the same two layers.
export function requestImage(img, path, rank, needsDecode = true, owner = img) {
  let entry = entries.get(img);
  if (!entry) {
    entry = { owners: new Map() };
    entries.set(img, entry);
  }
  entry.owners.set(owner, rank);
  entry.rank = Math.min(...entry.owners.values());
  img.fetchPriority = entry.rank <= priority.neighbor ? 'high' : 'low';
  entry.loaded ??= download(entry, () => startDownload(entry, img, path));
  if (!needsDecode) return entry.loaded;
  entry.ready ??= entry.loaded.then(() => {
    if (!entry.cancelled) return decode(entry, () => img.decode());
  });
  return entry.ready;
}

export function releaseImage(img, owner = img) {
  const entry = entries.get(img);
  if (!entry) return;
  entry.owners.delete(owner);
  if (entry.owners.size) {
    entry.rank = Math.min(...entry.owners.values());
    return;
  }
  entries.delete(img);
  entry.cancelled = true;
  entry.stop?.();
  img.removeAttribute('src');
}
