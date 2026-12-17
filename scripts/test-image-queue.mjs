import assert from 'node:assert/strict';
import test from 'node:test';
import { requestImage, releaseImage, priority } from '../js/image-queue.js';

const tick = () => new Promise(resolve => setImmediate(resolve));

test('download and decode limits, promotion, failures and cancellation', async () => {
  const starts = [];
  let active = 0, peak = 0;
  class MockImage {
    set src(path) { starts.push(path); }
    removeAttribute() {}
    async decode() {
      peak = Math.max(peak, ++active);
      await tick();
      active--;
      if (this === images[2]) throw new Error('decode failed');
    }
  }
  const images = Array.from({ length: 11 }, () => new MockImage());
  const jobs = images.map((image, i) => requestImage(image, String(i), priority.distant));
  const results = Promise.allSettled(jobs);
  assert.deepEqual(starts, ['0', '1', '2', '3', '4', '5']);
  assert.equal(requestImage(images[9], '9', priority.current), jobs[9]);
  releaseImage(images[8]); // queued
  releaseImage(images[0]); // downloading
  await tick();
  assert.equal(starts[6], '9');
  images[1].onerror();
  for (const img of images.slice(2, 6)) img.onload();
  await tick();
  assert.deepEqual(starts.slice(7), ['6', '7', '10']);
  for (const img of images.slice(6)) img.onload?.();
  assert.equal((await results).filter(r => r.status === 'rejected').length, 2);
  assert.equal(peak, 2);
  assert.equal(active, 0);
});

test('distant card promotes without reloading and stays pinned until results close', async () => {
  let downloads = 0, decodes = 0, releases = 0;
  const img = {
    set src(path) { downloads++; queueMicrotask(() => this.onload()); },
    async decode() { decodes++; },
    removeAttribute(name) { assert.equal(name, 'src'); releases++; }
  };
  const card = {}, versus = {};
  await requestImage(img, 'fighter', priority.distant, false, card);
  assert.equal(decodes, 0);
  await requestImage(img, 'fighter', priority.current, true, versus);
  await requestImage(img, 'fighter', priority.neighbor, true, card);
  releaseImage(img, card);
  assert.deepEqual([downloads, decodes, releases], [1, 1, 0]);
  releaseImage(img, versus);
  assert.equal(releases, 1);
});
