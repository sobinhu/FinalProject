export function setupNetworkStatus(send) {
  const button = document.getElementById('network-status');
  const label = button.querySelector('span');
  const key = 'network-collapsed';
  let timer, id = 0, sent, average, last, jitter;
  try { label.hidden = localStorage.getItem(key) === '1'; } catch {}
  function describe() {
    button.title = label.hidden ? '顯示網路延遲' : '隱藏網路延遲';
    button.setAttribute('aria-label', button.title);
    button.setAttribute('aria-expanded', String(!label.hidden));
  }
  describe();
  button.onclick = () => {
    label.hidden = !label.hidden;
    describe();
    try { localStorage.setItem(key, label.hidden ? '1' : '0'); } catch {}
    button.blur();
  };

  function update(ms) {
    const color = ms == null ? '#b4bdd1' : ms < 60 ? '#58f5a6' : ms < 120 ? '#ffdb60' : '#ff8066';
    button.style.setProperty('--signal', color);
    label.textContent = 'Ping ' + (ms == null ? '—' : Math.round(ms)) +
      ' ms · 波動 ' + (jitter == null ? '—' : Math.round(jitter)) + ' ms';
  }
  function probe() {
    if (sent != null) {
      last = jitter = average = null;
      update(null);
    }
    sent = performance.now();
    send({ type: 'ping', id: ++id });
  }
  function stop() {
    clearInterval(timer);
    sent = last = jitter = average = null;
    button.hidden = true;
    update(null);
  }
  return {
    start() { stop(); probe(); timer = setInterval(probe, 1000); },
    stop,
    show(visible) { if (button.hidden === visible) button.hidden = !visible; },
    get rtt() { return average ?? 0; },
    receive(reply) {
      if (reply !== id || sent == null) return;
      const ms = performance.now() - sent;
      sent = null;
      if (last != null) {
        const delta = Math.abs(ms - last);
        jitter = jitter == null ? delta : .75 * jitter + .25 * delta;
      }
      average = average == null ? ms : .8 * average + .2 * ms;
      last = ms;
      update(ms);
    }
  };
}
