// Framework-free long-press state machine. One press produces exactly one outcome:
// a short press (calculator input), a long press (private access), or nothing.
export function createPressController({
  onShort, onLong, getConfig,
  setTimer = (fn, ms) => setTimeout(fn, ms), clearTimer = (id) => clearTimeout(id),
  now = () => Date.now(), tolerance = 16, cooldown = 1000,
}) {
  let active = null;
  let blockedUntil = 0;

  const drop = () => {
    if (active?.timer != null) clearTimer(active.timer);
    active = null;
  };

  return {
    down({ key, id, x = 0, y = 0 }) {
      let rollover = false;
      if (active) {
        if (active.id === id) return; // duplicate event for the same pointer
        // Fast two-finger typing: commit the first key, never treat this as a long press.
        if (!active.fired) onShort(active.key);
        drop();
        rollover = true;
      }
      const config = getConfig(key);
      const press = { key, id, x, y, fired: false, timer: null };
      active = press;
      if (!rollover && config.keys.includes(key) && now() >= blockedUntil) {
        press.timer = setTimer(() => {
          if (active !== press) return;
          press.fired = true;
          press.timer = null;
          blockedUntil = now() + cooldown;
          onLong(key);
        }, config.duration);
      }
    },
    move({ id, x, y }) {
      if (active?.id === id && !active.fired && Math.hypot(x - active.x, y - active.y) > tolerance) drop();
    },
    up({ id }) {
      if (active?.id !== id) return;
      const { fired, key } = active;
      drop();
      if (!fired) onShort(key);
    },
    cancel(event) {
      if (!event || active?.id === event.id) drop();
    },
    block() { drop(); blockedUntil = now() + cooldown; },
  };
}
