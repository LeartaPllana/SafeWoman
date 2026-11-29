import { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import Calculator from './calculator/Calculator.jsx';
import { initialState } from './calculator/engine.js';
import { PrivateProvider } from './private/PrivateContext.jsx';
import PrivateRoutes from './private/PrivateRoutes.jsx';
import { stopRingtone } from './lib/ringtone.js';
import { recordActivity } from './lib/activity.js';
import { load } from './lib/storage.js';

const HIDDEN_LIMIT = 60000; // return to the calculator after a minute in the background

export default function App() {
  const [unlocked, setUnlocked] = useState(false);
  const [calc, setCalc] = useState(initialState);
  const exitedAt = useRef(0);
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const unlock = useCallback(() => {
    setCalc(initialState);
    setUnlocked(true);
    navigate('/home', { replace: true });
  }, [navigate]);

  const openSos = useCallback(() => {
    if (Date.now() - exitedAt.current < 1000) return;
    setCalc(initialState);
    setUnlocked(true);
    recordActivity('sos_activation', load('country', null));
    navigate('/call', { replace: true, state: { active: true, from: '/' } });
  }, [navigate]);

  const quickExit = useCallback(() => {
    stopRingtone();
    exitedAt.current = Date.now();
    setCalc(initialState);
    setUnlocked(false); // unmounting the provider discards location and message text
    navigate('/', { replace: true });
  }, [navigate]);

  // Dialer and share sheet put the page in the background briefly, so there is a grace period.
  useEffect(() => {
    if (!unlocked) return undefined;
    let hiddenAt = null;
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') hiddenAt = Date.now();
      else if (hiddenAt && Date.now() - hiddenAt > HIDDEN_LIMIT) quickExit();
    };
    const onKey = (e) => { if (e.key === 'Escape') quickExit(); };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('keydown', onKey);
    };
  }, [unlocked, quickExit]);

  useEffect(() => { document.body.dataset.mode = unlocked ? 'private' : 'calculator'; }, [unlocked]);
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);

  if (!unlocked) {
    return (
      <Routes>
        <Route path="/" element={<Calculator state={calc} setState={setCalc} onUnlock={unlock} onSos={openSos} exitedAt={exitedAt} />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    );
  }
  return (
    <PrivateProvider quickExit={quickExit}>
      <PrivateRoutes />
    </PrivateProvider>
  );
}
