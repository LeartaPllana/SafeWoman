// On touch screens the private UI appears while the finger is still down. Lifting it would
// otherwise produce a click on whatever is now underneath. This swallows that one gesture.
export function shieldRelease(target = window, grace = 400) {
  let timer = null;
  const swallow = (e) => { e.preventDefault(); e.stopPropagation(); };
  const remove = () => {
    clearTimeout(timer);
    target.removeEventListener('click', swallow, true);
    target.removeEventListener('pointerup', released, true);
    target.removeEventListener('pointercancel', released, true);
    target.removeEventListener('pointerdown', remove, true);
  };
  const released = () => { clearTimeout(timer); timer = setTimeout(remove, grace); };
  target.addEventListener('click', swallow, true);
  target.addEventListener('pointerup', released, true);
  target.addEventListener('pointercancel', released, true);
  target.addEventListener('pointerdown', remove, true); // a new, deliberate touch works at once
  return remove;
}
