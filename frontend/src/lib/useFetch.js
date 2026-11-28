import { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';

export function useFetch(path) {
  const [state, setState] = useState({ path: null, data: null, error: null, loading: true });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    setState((s) => ({ ...s, error: null, loading: true }));
    api(path).then(
      (r) => alive && setState({ path, data: r.data, error: null, loading: false }),
      (error) => alive && setState({ path, data: null, error, loading: false }),
    );
    return () => { alive = false; };
  }, [path, tick]);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  // Never hand a caller data that belongs to a previous request path.
  if (state.path !== null && state.path !== path) return { data: null, error: null, loading: true, reload };
  return { data: state.data, error: state.error, loading: state.loading, reload };
}
