import { useEffect, useMemo, useRef } from 'react';
import { press } from './engine.js';
import { loadAccess } from './accessConfig.js';
import { createPressController } from './pressController.js';
import { shieldRelease } from '../lib/releaseShield.js';
import { useI18n } from '../i18n/index.jsx';

const KEYS = [
  'C', 'DEL', '%', '÷',
  '7', '8', '9', '×',
  '4', '5', '6', '−',
  '1', '2', '3', '+',
  '0', '.', '=',
];
const KEYBOARD = { '+': '+', '-': '−', '*': '×', x: '×', '/': '÷', '%': '%', '.': '.', ',': '.', '=': '=', Enter: '=', Backspace: 'DEL', Delete: 'C', Escape: 'C' };

export default function Calculator({ state, setState, onUnlock, exitedAt }) {
  const { t } = useI18n();
  const config = useMemo(loadAccess, []);
  const stateRef = useRef(state);
  stateRef.current = state;
  const handlers = useRef({});

  handlers.current.short = (key) => {
    // Optional accessible alternative: type the personal code, then "=".
    const current = stateRef.current;
    if (key === '=' && config.code && current.expr === config.code && current.result === null) return onUnlock();
    const next = press(current, key);
    stateRef.current = next;
    return setState(next);
  };
  handlers.current.long = () => {
    shieldRelease();
    navigator.vibrate?.(30);
    onUnlock();
  };

  const controller = useMemo(() => {
    const c = createPressController({
      onShort: (k) => handlers.current.short(k),
      onLong: (k) => handlers.current.long(k),
      getConfig: () => config,
    });
    // Right after a quick exit, a still-held finger must not reopen the private screens.
    if (Date.now() - exitedAt.current < 1000) c.block();
    return c;
  }, [config, exitedAt]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      if ((e.key === 'Enter' || e.key === ' ') && e.target.closest?.('button')) return; // handled by click
      const key = /^\d$/.test(e.key) ? e.key : KEYBOARD[e.key];
      if (!key) return;
      e.preventDefault();
      handlers.current.short(key);
    };
    const cancel = () => controller.cancel();
    window.addEventListener('keydown', onKey);
    window.addEventListener('blur', cancel);
    document.addEventListener('visibilitychange', cancel);
    return () => {
      controller.cancel();
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('blur', cancel);
      document.removeEventListener('visibilitychange', cancel);
    };
  }, [controller]);

  const label = { C: t('calc.clear'), DEL: t('calc.delete'), '%': t('calc.percent'), '=': t('calc.equals') };

  return (
    <main className="calc">
      <div className="calc-body">
        <output className="calc-screen" aria-label={t('calc.display')} aria-live="polite">
          <span className="calc-history">{state.result ?? ' '}</span>
          <span className={`calc-value${state.expr.length > 11 ? ' small' : ''}`}>
            {state.error ? t('calc.error') : state.expr || '0'}
          </span>
        </output>
        {/* Pointer events cover mouse, touch and pen, so there are no duplicate touch/mouse events. */}
        <div className="calc-keys" onContextMenu={(e) => e.preventDefault()}>
          {KEYS.map((key) => (
            <button
              key={key}
              type="button"
              data-key={key}
              aria-label={label[key]}
              className={`calc-key${/[÷×−+=]/.test(key) ? ' op' : ''}${['C', 'DEL', '%'].includes(key) ? ' fn' : ''}${key === '0' ? ' wide' : ''}`}
              onMouseDown={(e) => e.preventDefault()} /* keeps Enter meaning "=" after a mouse click */
              onPointerDown={(e) => {
                if (e.button !== 0) return;
                controller.down({ key, id: e.pointerId, x: e.clientX, y: e.clientY });
              }}
              onPointerMove={(e) => controller.move({ id: e.pointerId, x: e.clientX, y: e.clientY })}
              onPointerUp={(e) => controller.up({ id: e.pointerId })}
              onPointerCancel={(e) => controller.cancel({ id: e.pointerId })}
              onPointerLeave={(e) => controller.cancel({ id: e.pointerId })}
              onClick={(e) => { if (e.detail === 0) handlers.current.short(key); }}
            >
              {key === 'DEL' ? '⌫' : key}
            </button>
          ))}
        </div>
      </div>
    </main>
  );
}
