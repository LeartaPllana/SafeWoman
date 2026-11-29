import { useEffect, useMemo, useRef, useState } from 'react';
import { press } from './engine.js';
import { loadAccess } from './accessConfig.js';
import { createPressController } from './pressController.js';
import { shieldRelease } from '../lib/releaseShield.js';
import { useI18n } from '../i18n/index.jsx';

const SOS_PRESS = { keys: ['C'], duration: 800 };

const KEYS = [
  'C', 'DEL', '%', '÷',
  '7', '8', '9', '×',
  '4', '5', '6', '−',
  '1', '2', '3', '+',
  '0', '.', '=',
];
const DESKTOP_QUERY = '(min-width: 720px) and (hover: hover) and (pointer: fine)';
const DESKTOP_KEYS = [
  'C', 'CE', '%', 'DEL',
  'square', 'root', 'inverse', KEYS[3],
  KEYS[4], KEYS[5], KEYS[6], KEYS[7],
  KEYS[8], KEYS[9], KEYS[10], KEYS[11],
  KEYS[12], KEYS[13], KEYS[14], KEYS[15],
  'sign', '0', '.', '=',
];
const EXTRA_LABELS = { square: 'x²', root: '√x', inverse: '1/x', sign: '±' };
const KEYBOARD = { '+': '+', '-': '−', '*': '×', x: '×', '/': '÷', '%': '%', '.': '.', ',': '.', '=': '=', Enter: '=', Backspace: 'DEL', Delete: 'C', Escape: 'C' };

export default function Calculator({ state, setState, onUnlock, onSos, exitedAt }) {
  const { t } = useI18n();
  const [history, setHistory] = useState([]);
  const [desktop, setDesktop] = useState(() => window.matchMedia(DESKTOP_QUERY).matches);
  useEffect(() => {
    const media = window.matchMedia(DESKTOP_QUERY);
    const update = () => setDesktop(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  const config = useMemo(loadAccess, []);
  const stateRef = useRef(state);
  stateRef.current = state;
  const handlers = useRef({});

  handlers.current.short = (key) => {
    // Optional accessible alternative: type the personal code, then "=".
    const current = stateRef.current;
    if (key === '=' && config.code && current.expr === config.code && current.result === null) return onUnlock();
    const next = press(current, key);
    if (key === '=' && next !== current && !next.error && next.result !== null) {
      setHistory((entries) => [{ expression: next.result, value: next.expr }, ...entries].slice(0, 30));
    }
    stateRef.current = next;
    return setState(next);
  };
  handlers.current.long = (key) => {
    shieldRelease();
    navigator.vibrate?.(30);
    if (key === 'C') onSos();
    else onUnlock();
  };

  const controller = useMemo(() => {
    const c = createPressController({
      onShort: (k) => handlers.current.short(k),
      onLong: (k) => handlers.current.long(k),
      getConfig: (key) => key === 'C' ? SOS_PRESS : config,
    });
    // Right after a quick exit, a still-held finger must not reopen the private screens.
    if (Date.now() - exitedAt.current < 1000) c.block();
    return c;
  }, [config, exitedAt]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key.toLowerCase() === 'c') {
        e.preventDefault();
        if (!e.repeat) controller.down({ key: 'C', id: 'keyboard-c' });
        return;
      }
      if (e.repeat) return;
      if ((e.key === 'Enter' || e.key === ' ') && e.target.closest?.('button')) return; // handled by click
      const key = /^\d$/.test(e.key) ? e.key : KEYBOARD[e.key];
      if (!key) return;
      e.preventDefault();
      handlers.current.short(key);
    };
    const onKeyUp = (e) => {
      if (e.key.toLowerCase() === 'c') controller.up({ id: 'keyboard-c' });
    };
    const cancel = () => controller.cancel();
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', cancel);
    document.addEventListener('visibilitychange', cancel);
    return () => {
      controller.cancel();
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKeyUp);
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
          {(desktop ? DESKTOP_KEYS : KEYS).map((key) => (
            <button
              key={key}
              type="button"
              data-key={key}
              aria-label={label[key]}
              className={`calc-key${/[÷×−+=]/.test(key) ? ' op' : ''}${['C', 'DEL', '%'].includes(key) ? ' fn' : ''}${key === '0' && !desktop ? ' wide' : ''}`}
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
              {key === 'DEL' ? '⌫' : (EXTRA_LABELS[key] ?? key)}
            </button>
          ))}
        </div>
      </div>
      <details className="calc-desktop-history">
        <summary>{t('adm.history')}</summary>
        <div className="calc-history-panel">
        <header className="calc-history-head">
          {history.length > 0 && <button type="button" className="calc-history-clear" onClick={() => setHistory([])}>{t('calc.clear')}</button>}
        </header>
        {history.length === 0 ? <p>{t('adm.empty')}</p> : (
          <ol>
            {history.map(({ expression, value }, index) => (
              <li key={index}><span>{expression} =</span><strong>{value}</strong></li>
            ))}
          </ol>
        )}
        </div>
      </details>
    </main>
  );
}
