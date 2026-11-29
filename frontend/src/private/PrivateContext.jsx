import { createContext, useCallback, useContext, useState } from 'react';
import { loadContacts, saveContacts } from './contacts.js';
import { requestPosition } from '../lib/location.js';
import { load, save } from '../lib/storage.js';
import { prime } from '../lib/ringtone.js';
import { recordActivity } from '../lib/activity.js';
import { useNavigate, useLocation } from 'react-router-dom';

const Ctx = createContext(null);
export const usePrivate = () => useContext(Ctx);

export const DEFAULT_FAKE = { caller: 'mom', custom: '', sound: true };

export function PrivateProvider({ quickExit, children }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [contacts, setContacts] = useState(loadContacts);
  const [location, setLocation] = useState({ status: 'idle', position: null }); // memory only
  const [fakePrefs, setFakePrefsState] = useState(() => ({ ...DEFAULT_FAKE, ...load('call', {}) }));

  const updateContacts = useCallback((list) => {
    setContacts(list);
    return saveContacts(list);
  }, []);

  const locate = useCallback(async ({ quick = false } = {}) => {
    setLocation((l) => ({ ...l, status: 'loading' }));
    const result = await requestPosition(undefined, undefined, { quick });
    setLocation(result);
    return result;
  }, []);

  const setFakePrefs = useCallback((p) => { setFakePrefsState(p); save('call', p); }, []);

  const startFakeCall = useCallback((delay = 0, { active = false } = {}) => {
    if (!active) prime(); // must happen inside the tap
    recordActivity(active ? 'sos_activation' : 'fake_call_activated', load('country', null));
    navigate('/call', { state: { delay, active, from: pathname === '/call' ? '/home' : pathname } });
  }, [navigate, pathname]);

  return (
    <Ctx.Provider value={{ quickExit, contacts, updateContacts, location, locate, fakePrefs, setFakePrefs, startFakeCall }}>
      {children}
    </Ctx.Provider>
  );
}
