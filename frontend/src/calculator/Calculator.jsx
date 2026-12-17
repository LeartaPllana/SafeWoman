import { useEffect, useMemo, useRef, useState } from 'react';
import { evaluate, press } from './engine.js';
import { loadAccess } from './accessConfig.js';
import { createPressController } from './pressController.js';
import { shieldRelease } from '../lib/releaseShield.js';
import { useI18n } from '../i18n/index.jsx';
import { ArrowDownUp, Calculator as CalculatorIcon, ChevronsUpDown, Clock3, Trash2 } from 'lucide-react';

const SOS_PRESS = { keys: ['C'], duration: 800 };

const KEYS = [
  'C', 'DEL', '%', '÷',
  '7', '8', '9', '×',
  '4', '5', '6', '−',
  '1', '2', '3', '+',
  'sign', '0', '.', '=',
];
const DESKTOP_QUERY = '(min-width: 720px) and (hover: hover) and (pointer: fine)';
const DESKTOP_STANDARD_KEYS = [
  '%', 'CE', 'C', 'DEL',
  'inverse', 'square', 'root', KEYS[3],
  '7', '8', '9', KEYS[7],
  '4', '5', '6', KEYS[11],
  '1', '2', '3', '+',
  'sign', '0', '.', '=',
];
const DISPLAY_LABELS = { C: 'AC' };
const MOBILE_KEYS = [KEYS[1], KEYS[0], ...KEYS.slice(2)];
const SCIENTIFIC_KEYS = ['(', ')', 'mc', 'm+', 'm−', 'mr', '2nd', 'x²', 'x³', 'xʸ', 'eˣ', '10ˣ', '1/x', '²√x', '³√x', 'ʸ√x', 'ln', 'log₁₀', 'x!', 'sin', 'cos', 'tan', 'e', 'EE', 'Rand', 'sinh', 'cosh', 'tanh', 'π', 'Rad', 'DEL', 'C', '%', KEYS[3], '7', '8', '9', KEYS[7], '4', '5', '6', KEYS[11], '1', '2', '3', '+', 'sign', '0', '.', '='];
const CURRENCIES = ['EUR', 'USD', 'GBP', 'CHF'];
const CURRENCY_RATES = { EUR: 1, USD: 1.08, GBP: 0.86, CHF: 0.94 };
const DESKTOP_KEYS = [
  'C', 'CE', '%', 'DEL',
  'square', 'root', 'inverse', KEYS[3],
  '7', '8', '9', 'Ã—',
  '4', '5', '6', 'âˆ’',
  '1', '2', '3', '+',
  'sign', '0', '.', '=',
];
const EXTRA_LABELS = { square: 'x²', root: '√x', inverse: '1/x', sign: '±' };
const KEYBOARD = { '+': '+', '-': '−', '*': '×', x: '×', '/': '÷', '%': '%', '.': '.', ',': '.', '=': '=', Enter: '=', Backspace: 'DEL', Delete: 'C', Escape: 'C' };

let clickAudioContext;
function playCalculatorClick() {
  // Keep click audio for the phone/app experience only; web/desktop stays silent.
  if (window.matchMedia?.('(min-width: 720px) and (hover: hover) and (pointer: fine)').matches) return;
  try {
    clickAudioContext ??= new AudioContext();
    const now = clickAudioContext.currentTime;
    const oscillator = clickAudioContext.createOscillator();
    const gain = clickAudioContext.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(1650, now);
    gain.gain.setValueAtTime(0.022, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.025);
    oscillator.connect(gain).connect(clickAudioContext.destination);
    oscillator.start(now);
    oscillator.stop(now + 0.025);
  } catch { /* Sound is optional when the browser blocks it. */ }
}

export default function Calculator({ state, setState, onUnlock, onSos, exitedAt }) {
  const { t } = useI18n();
  const [history, setHistory] = useState([]);
  const [memory, setMemory] = useState(0);
  const [showHistory, setShowHistory] = useState(false);
  const [panelTab, setPanelTab] = useState('history');
  const [showModes, setShowModes] = useState(false);
  const [editingHistory, setEditingHistory] = useState(false);
  const [mobileMode, setMobileMode] = useState('basic');
  const [scientificSecond, setScientificSecond] = useState(false);
  const [scientificRadians, setScientificRadians] = useState(true);
  const [convertPair, setConvertPair] = useState(['EUR', 'USD']);
  const convertAmount = Number.parseFloat(state.expr) || 0;
  const convertRate = CURRENCY_RATES[convertPair[1]] / CURRENCY_RATES[convertPair[0]];
  const convertedAmount = (convertAmount * convertRate).toFixed(2);
  const changeCurrency = (side) => setConvertPair(([from, to]) => {
    const current = side === 'from' ? from : to;
    const next = CURRENCIES[(CURRENCIES.indexOf(current) + 1) % CURRENCIES.length];
    return side === 'from' ? [next, next === to ? from : to] : [from, next === from ? to : next];
  });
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
    playCalculatorClick();
    key = ({ mc: 'MC', mr: 'MR', 'm+': 'M+', 'm−': 'M−' }[key] ?? key);
    // The discreet first X key opens SOS Emergency in the public calculator.
    // Scientific mode keeps its normal delete behaviour.
    if (mobileMode !== 'scientific' && key === 'DEL') return onSos();
    if (!desktop && mobileMode === 'scientific') {
      const source = stateRef.current.expr || '0';
      let value = NaN;
      try { value = Number(evaluate(source.replace(/e−/g, 'e-'))); } catch { /* incomplete expression; let press() append the next key */ }
      const unaryScientific = {
        'x²': (n) => n ** 2,
        'x³': (n) => n ** 3,
        'eˣ': (n) => Math.exp(n),
        '10ˣ': (n) => 10 ** n,
        '1/x': (n) => 1 / n,
        '²√x': (n) => Math.sqrt(n),
        '³√x': (n) => Math.cbrt(n),
        'ln': (n) => Math.log(n),
        'log₁₀': (n) => Math.log10(n),
        'sin': (n) => Math.sin(scientificRadians ? n : n * Math.PI / 180),
        'cos': (n) => Math.cos(scientificRadians ? n : n * Math.PI / 180),
        'tan': (n) => Math.tan(scientificRadians ? n : n * Math.PI / 180),
        'sinh': (n) => Math.sinh(n),
        'cosh': (n) => Math.cosh(n),
        'tanh': (n) => Math.tanh(n),
        'x!': (n) => n >= 0 && n <= 170 && Number.isInteger(n)
          ? Array.from({ length: n }, (_, i) => i + 1).reduce((a, b) => a * b, 1)
          : NaN,
      };
      if (unaryScientific[key]) {
        const result = unaryScientific[key](value);
        const next = Number.isFinite(result) ? { expr: String(result), result: source, error: false } : { ...stateRef.current, error: true };
        stateRef.current = next;
        return setState(next);
      }
      if (key === 'π' || key === 'e') {
        const next = { expr: String(key === 'π' ? Math.PI : Math.E), result: null, error: false };
        stateRef.current = next;
        return setState(next);
      }
      if (key === 'Rand') {
        const next = { expr: String(Math.random()), result: null, error: false };
        stateRef.current = next;
        return setState(next);
      }
      if (key === '2nd') return setScientificSecond((active) => !active);
      if (key === 'Rad') return setScientificRadians((active) => !active);
      if (key === 'EE') {
        const next = { expr: `${source}e`, result: null, error: false };
        stateRef.current = next;
        return setState(next);
      }
      if (key === 'xʸ') {
        const next = { ...stateRef.current, expr: `${source}^`, result: null, error: false };
        stateRef.current = next;
        return setState(next);
      }
    }
    if (['MC', 'MR', 'M+', 'M−', 'MS'].includes(key)) {
      if (key === 'MC') return setMemory(0);
      if (key === 'MR') {
        const next = { expr: String(memory), result: null, error: false };
        stateRef.current = next;
        return setState(next);
      }
      let value = Number(stateRef.current.expr);
      if (!Number.isFinite(value)) {
        try { value = evaluate(stateRef.current.expr || '0'); } catch { value = 0; }
      }
      if (key === 'MS') setMemory(value);
      if (key === 'M+') setMemory((current) => current + value);
      if (key === 'M−') setMemory((current) => current - value);
      return;
    }
    // Optional accessible alternative: type the personal code, then "=".
    const current = stateRef.current;
    if (key === '=' && config.code && current.expr === config.code && current.result === null) return onUnlock();
    const next = press(current, key);
    if (key === '=' && next !== current && !next.error && next.result !== null) {
      setHistory((entries) => [{ expression: current.expr, value: next.expr }, ...entries].slice(0, 30));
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
    <main className={`calc${showHistory ? ' showing-history' : ''}`}>
      <header className="calc-desktop-header">
        <span>Standard</span>
      </header>
      <aside className="calc-right-panel">
        <div className="calc-panel-tabs"><button type="button" className={panelTab === 'history' ? 'active' : ''} onClick={() => setPanelTab('history')}>History</button><button type="button" className={panelTab === 'memory' ? 'active' : ''} onClick={() => setPanelTab('memory')}>Memory</button></div>
        <div className="calc-panel-underline" />
        {panelTab === 'memory' ? <p className="calc-panel-empty">There’s no memory yet.</p> : history.length === 0 ? <p className="calc-panel-empty">There’s no history yet.</p> : (
          <div className="calc-panel-history">
            {history.map(({ expression, value }, index) => (
              <div className="calc-panel-history-item" key={`${expression}-${index}`}><span>{expression}</span><strong>{value}</strong></div>
            ))}
            <button type="button" className="calc-panel-trash" aria-label="Clear history" onClick={() => setHistory([])}><Trash2 size={18} /></button>
          </div>
        )}
      </aside>
      {!desktop && <div className="calc-topbar">
        <button type="button" className="calc-top-icon" aria-label={t('adm.history')} onClick={() => { setShowHistory(true); setShowModes(false); }}><Clock3 size={18} /></button>
        <button type="button" className="calc-top-icon" aria-label={t('calc.display')} onClick={() => { setShowHistory(false); setMobileMode((mode) => mode === 'convert' ? 'basic' : mode); setShowModes((open) => !open); }}><CalculatorIcon size={18} /></button>
      </div>}
      {!desktop && showModes && <div className="calc-mobile-modes">
        <button type="button" onClick={() => { setState(initialState); stateRef.current = initialState; setMobileMode('basic'); setShowModes(false); }}>{mobileMode === 'basic' ? '✓' : '　'}　⌁　Basic</button>
        <button type="button" onTouchStart={() => { setMobileMode('scientific'); setShowHistory(false); setShowModes(false); }} onMouseDown={() => { setMobileMode('scientific'); setShowHistory(false); setShowModes(false); }} onTouchEnd={() => { setState(initialState); stateRef.current = initialState; setMobileMode('scientific'); setShowHistory(false); setShowModes(false); }} onPointerUp={() => { setState(initialState); stateRef.current = initialState; setMobileMode('scientific'); setShowHistory(false); setShowModes(false); }} onClick={() => { setState(initialState); stateRef.current = initialState; setMobileMode('scientific'); setShowHistory(false); setShowModes(false); }}>{mobileMode === 'scientific' ? '✓' : '　'}　f(x)　Scientific</button>
        <button type="button" onClick={() => { setMobileMode('notes'); setShowModes(false); }}>{mobileMode === 'notes' ? '✓' : '　'}　𝑥⁄𝑦　Math Notes</button>
        <hr /><button type="button" onClick={() => { setMobileMode((mode) => mode === 'convert' ? 'basic' : 'convert'); setShowModes(false); }}>{mobileMode === 'convert' ? '✓' : '　'}　⇄　Convert</button>
      </div>}
      {!desktop && <section className="calc-mobile-history" aria-label={t('adm.history')}>
        <header><button type="button" className="history-edit" onClick={() => setEditingHistory((editing) => !editing)}>{editingHistory ? 'Done' : 'Edit'}</button><button type="button" className="history-close" onClick={() => setShowHistory(false)} aria-label="Close history">×</button></header>
        <div className="history-day">Today</div>
        {history.length === 0 ? <p>There’s no history yet.</p> : history.map(({ expression, value }, index) => (
          <div className="calc-mobile-history-item" key={`${expression}-${index}`}><span>{expression}</span><strong>{value}</strong>{editingHistory && <button type="button" onClick={() => setHistory((entries) => entries.filter((_, itemIndex) => itemIndex !== index))} aria-label={t('calc.delete')}><Trash2 size={16} /></button>}</div>
        ))}
        {history.length > 0 && <button type="button" className="history-clear-mobile" onClick={() => setHistory([])}><Trash2 size={17} /> Clear history</button>}
      </section>}
      {!desktop && mobileMode === 'notes' ? <section className="calc-mobile-notes"><h1>Math Notes</h1><small>No Notes</small><div className="notes-empty">▤<strong>No Notes</strong></div><button className="notes-compose" type="button">↗</button></section> : <div className={`calc-body mobile-mode-${mobileMode}`}>
        <output className="calc-screen" aria-label={t('calc.display')} aria-live="polite">
          {!desktop && mobileMode === 'convert' && <div className="convert-units"><button type="button" className="convert-swap" onClick={() => setConvertPair(([from, to]) => [to, from])} aria-label="Swap currencies"><ArrowDownUp size={16} /></button><button type="button" onClick={() => changeCurrency('from')}><strong>{convertAmount}</strong> {convertPair[0]} <ChevronsUpDown size={12} /></button><button type="button" onClick={() => changeCurrency('to')}><strong>{convertedAmount}</strong> {convertPair[1]} <ChevronsUpDown size={12} /></button></div>}
          <span className="calc-history">{state.result ?? ' '}</span>
          <span className={`calc-value${state.error || state.expr.length > 8 ? ' small' : ''}`}>
            {state.error ? t('calc.error') : state.expr || '0'}
          </span>
        </output>
        <div className="calc-memory-bar">
          {['MC', 'MR', 'M+', 'M−', 'MS'].map((key) => (
            <button key={key} type="button" onClick={() => handlers.current.short(key)}>{key}</button>
          ))}
        </div>
        {/* Pointer events cover mouse, touch and pen, so there are no duplicate touch/mouse events. */}
        <div className="calc-keys" onContextMenu={(e) => e.preventDefault()}>
          {(desktop ? DESKTOP_STANDARD_KEYS : mobileMode === 'scientific' ? SCIENTIFIC_KEYS : MOBILE_KEYS).map((key) => (
            <button
              key={key}
              type="button"
              data-key={key}
              aria-label={label[key]}
              className={`calc-key${/[÷×−+=]/.test(key) ? ' op' : ''}${['C', 'DEL', '%'].includes(key) ? ' fn' : ''}${key === '0' && !desktop ? ' wide' : ''}`}
              onMouseDown={(e) => { if (desktop || mobileMode !== 'scientific') e.preventDefault(); }} /* keep the web keyboard behavior; mobile Scientific uses native taps */
              onPointerDown={(e) => {
                if (!desktop && mobileMode === 'scientific') return;
                if (e.button !== 0) return;
                controller.down({ key, id: e.pointerId, x: e.clientX, y: e.clientY });
              }}
              onPointerMove={(e) => { if (!(!desktop && mobileMode === 'scientific')) controller.move({ id: e.pointerId, x: e.clientX, y: e.clientY }); }}
              onPointerUp={(e) => { if (!desktop && mobileMode === 'scientific') handlers.current.short(key); else controller.up({ id: e.pointerId }); }}
              onPointerCancel={(e) => { if (!(!desktop && mobileMode === 'scientific')) controller.cancel({ id: e.pointerId }); }}
              onPointerLeave={(e) => { if (e.pointerType === 'mouse' && !(!desktop && mobileMode === 'scientific')) controller.cancel({ id: e.pointerId }); }}
              onClick={(e) => {
                if (!desktop && mobileMode === 'scientific') return;
                if (key === 'C') {
                  handlers.current.short('C');
                  return;
                }
                if (e.detail === 0) handlers.current.short(key);
              }}
            >
              {key === 'sign' && !desktop ? '±' : (key === 'DEL' ? '⌫' : ((!desktop && mobileMode === 'scientific' && key === 'C') ? 'AC' : ((desktop && key === 'C') ? 'C' : (DISPLAY_LABELS[key] ?? EXTRA_LABELS[key] ?? ({ [KEYS[3]]: '÷', [KEYS[7]]: '×', [KEYS[11]]: '−' }[key] ?? (key === '.' ? ',' : key))))))}
            </button>
          ))}
        </div>
      </div>}
      {!desktop && <details className="calc-desktop-history">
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
      </details>}
    </main>
  );
}
