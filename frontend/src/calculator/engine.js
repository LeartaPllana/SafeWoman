// A real expression calculator with operator precedence. No eval().
export const OPERATORS = ['+', '−', '×', '÷'];
const MAX_LENGTH = 60;

export const initialState = { expr: '', result: null, error: false };

function tokenize(expr) {
  return expr.match(/\d+(\.\d*)?(e[+-]?\d+)?|\.\d+|[()+^+−×÷%]/g) || [];
}

/** Throws on malformed input or division by zero. */
export function evaluate(expr) {
  const tokens = tokenize(expr);
  let pos = 0;

  function factor() {
    let sign = 1;
    while (tokens[pos] === '−' || tokens[pos] === '+') if (tokens[pos++] === '−') sign = -sign;
    let value;
    if (tokens[pos] === '(') {
      pos++;
      value = expression();
      if (tokens[pos++] !== ')') throw new Error('syntax');
    } else {
      const t = tokens[pos++];
      value = Number(t);
      if (t === undefined || Number.isNaN(value)) throw new Error('syntax');
    }
    let percents = 0;
    while (tokens[pos] === '%') { pos++; percents++; }
    return { value: sign * value, percents };
  }
  const resolve = (f) => f.value / 100 ** f.percents;

  function term() {
    const first = factor();
    let value = resolve(first);
    let single = true;
    while (tokens[pos] === '^') {
      pos++;
      value **= resolve(factor());
      single = false;
    }
    while (tokens[pos] === '×' || tokens[pos] === '÷') {
      const op = tokens[pos++];
      const rhs = resolve(factor());
      if (op === '÷' && rhs === 0) throw new Error('divide_by_zero');
      value = op === '×' ? value * rhs : value / rhs;
      single = false;
    }
    return { value, isPercent: single && first.percents === 1 };
  }

  function expression() {
    let total = term().value;
    while (tokens[pos] === '+' || tokens[pos] === '−') {
      const op = tokens[pos++];
      const t = term();
      const rhs = t.isPercent ? total * t.value : t.value;
      total = op === '+' ? total + rhs : total - rhs;
    }
    return total;
  }
  const total = expression();
  if (pos !== tokens.length || !Number.isFinite(total)) throw new Error('syntax');
  return total;
}

export function format(n) {
  const rounded = Number(n.toPrecision(12));
  return String(Object.is(rounded, -0) ? 0 : rounded).replace(/-/g, '−');
}

const lastNumber = (expr) => expr.match(/(\d+(\.\d*)?(e[+−]?\d+)?|\.\d+)$/)?.[0] ?? '';
// format() may produce exponent notation; evaluate() needs an ASCII sign there.
const normalise = (expr) => expr.replace(/e−/g, 'e-');

const unary = {
  square: (value) => value ** 2,
  root: Math.sqrt,
  inverse: (value) => 1 / value,
  sign: (value) => -value,
};

export function press(state, key) {
  if (key === 'C') return initialState;
  if (key === 'CE') {
    if (state.error || state.result !== null) return initialState;
    const entry = state.expr.match(/(?:−?\d+(?:\.\d*)?(?:e[+−]?\d+)?|−?\.\d+)%*$/)?.[0];
    if (!entry) return state;
    const start = state.expr.length - entry.length;
    const keepMinus = entry.startsWith('−') && start > 0 && !OPERATORS.includes(state.expr[start - 1]);
    return { ...initialState, expr: state.expr.slice(0, start + Number(keepMinus)) };
  }
  if (Object.hasOwn(unary, key)) {
    if (state.error) return state;
    try {
      const value = unary[key](state.expr ? evaluate(normalise(state.expr)) : 0);
      if (!Number.isFinite(value)) throw new Error('invalid result');
      return { expr: format(value), result: state.expr || '0', error: false };
    } catch {
      return { ...state, error: true };
    }
  }
  if (key === '=') {
    if (!state.expr || state.error) return state;
    const source = state.expr.replace(/[+−×÷.]+$/, '');
    try {
      const out = format(evaluate(normalise(source)));
      return { expr: out, result: source, error: false };
    } catch {
      return { expr: state.expr, result: null, error: true };
    }
  }
  let { expr } = state;
  const justEvaluated = state.result !== null;
  if (key === 'DEL') {
    return { expr: justEvaluated ? '' : expr.slice(0, -1), result: null, error: false };
  }
  // A digit or point after "=" starts a new calculation; an operator continues it.
  if (justEvaluated && /^[\d.]$/.test(key)) expr = '';
  if (expr.length >= MAX_LENGTH) return state;

  if (/^\d$/.test(key)) {
    if (expr.endsWith('%')) expr += '×';
    if (lastNumber(expr) === '0') expr = expr.slice(0, -1);
    expr += key;
  } else if (key === '.') {
    const num = lastNumber(expr);
    if (num.includes('.') || num.includes('e')) return state;
    if (expr.endsWith('%')) expr += '×';
    expr += num ? '.' : '0.';
  } else if (OPERATORS.includes(key)) {
    const base = expr.replace(/\.$/, '');
    if (!base) expr = key === '−' ? '−' : '';
    else if (/[×÷]$/.test(base) && key === '−') expr = `${base}−`;
    else {
      const trimmed = base.replace(/[+−×÷]+$/, '');
      expr = trimmed ? trimmed + key : key === '−' ? '−' : '';
    }
  } else if (key === '%') {
    if (!/[\d%.]$/.test(expr)) return state;
    expr = `${expr.replace(/\.$/, '')}%`;
  } else if (key === '(' || key === ')') {
    expr += key;
  } else if (key === 'xʸ') {
    expr += '^';
  } else return state;

  return { expr, result: null, error: false };
}
