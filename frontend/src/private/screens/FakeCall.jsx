import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Phone, PhoneOff, MessageSquare, User, Volume2, VolumeX } from 'lucide-react';
import { Screen, QuickExit } from '../ui.jsx';
import { usePrivate } from '../PrivateContext.jsx';
import { useI18n } from '../../i18n/index.jsx';
import { prime, startRingtone, stopRingtone } from '../../lib/ringtone.js';
import { recordActivity } from '../../lib/activity.js';
import { load } from '../../lib/storage.js';

const CALLERS = ['mom', 'sister', 'friend', 'brother', 'family'];
const PROMPTS = [1, 2, 3, 4, 5];

const VOICE_TEXT = "Hey, where are you right now? What are you up to? I'm nearby. Want me to come meet you?";

export function FakeSetup() {
  const { t } = useI18n();
  const { fakePrefs, setFakePrefs, startFakeCall } = usePrivate();
  return (
    <Screen title={t('fake.title')}>
      <button type="button" className="btn btn-primary btn-xl" onClick={() => startFakeCall(0)}>{t('fake.start')}</button>
      <div className="row grow">
        <button type="button" className="btn" onClick={() => startFakeCall(5)}>{t('fake.delay5')}</button>
        <button type="button" className="btn" onClick={() => startFakeCall(10)}>{t('fake.delay10')}</button>
      </div>
      <section className="card">
        <fieldset className="chips">
          <legend>{t('fake.caller')}</legend>
          {CALLERS.map((c) => (
            <button key={c} type="button" aria-pressed={fakePrefs.caller === c && !fakePrefs.custom} className="chip"
              onClick={() => setFakePrefs({ ...fakePrefs, caller: c, custom: '' })}>{t(`fake.caller.${c}`)}</button>
          ))}
        </fieldset>
        <label className="field">{t('fake.custom')}
          <input value={fakePrefs.custom} maxLength={30} autoComplete="off" onChange={(e) => setFakePrefs({ ...fakePrefs, custom: e.target.value })} />
        </label>
        <label className="check"><input type="checkbox" checked={fakePrefs.sound} onChange={(e) => setFakePrefs({ ...fakePrefs, sound: e.target.checked })} /> {t('fake.sound')}</label>
      </section>
      <p className="notice">{t('fake.explain')}</p>
    </Screen>
  );
}

const clock = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

export function FakeCallScreen() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { state } = useLocation();
  const { fakePrefs, quickExit } = usePrivate();
  const delay = [5, 10].includes(state?.delay) ? state.delay : 0;
  const [phase, setPhase] = useState(state?.active ? 'active' : delay ? 'waiting' : 'incoming');
  const [remaining, setRemaining] = useState(delay);
  const [muted, setMuted] = useState(!fakePrefs.sound);
  const [blocked, setBlocked] = useState(false);
  const [ringAttempt, setRingAttempt] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [prompt, setPrompt] = useState(0);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [voiceBusy, setVoiceBusy] = useState(false);
  const [voiceFailed, setVoiceFailed] = useState(false);
  const audioRef = useRef(null);
  const speechRef = useRef(null);
  const voiceRequested = useRef(false);
  const callEnded = useRef(false);
  const completionLogged = useRef(false);
  const deadline = useRef(Date.now() + delay * 1000);
  const answeredAt = useRef(state?.active ? Date.now() : 0);
  const CallerIcon = state?.active ? Phone : User;
  const caller = state?.active ? 'SOS Emergency Call' : fakePrefs.custom.trim() || t(`fake.caller.${fakePrefs.caller}`);

  async function playVoice() {
    if (voiceRequested.current) return;
    voiceRequested.current = true;
    setVoiceBusy(true);
    setVoiceFailed(false);
    try {
      const response = await fetch('/api/ai/text-to-speech', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'X-Requested-With': 'nora-admin', 'Content-Type': 'application/json' },
        body: JSON.stringify({ consent: true, lang: 'en', text: VOICE_TEXT }),
      });
      if (!response.ok) throw new Error('Speech synthesis failed');
      const clip = await response.blob();
      if (callEnded.current) return;
      const audio = new Audio(URL.createObjectURL(clip));
      audioRef.current = audio;
      audio.onended = stopVoice;
      await audio.play();
      if (!callEnded.current && audioRef.current === audio) setVoiceEnabled(true);
    } catch {
      if (!callEnded.current) {
        clearAudio();
        try {
          const utterance = new SpeechSynthesisUtterance(VOICE_TEXT);
          utterance.lang = 'en-US';
          speechRef.current = utterance;
          utterance.onend = stopVoice;
          utterance.onerror = () => { stopVoice(); setVoiceFailed(true); };
          window.speechSynthesis.speak(utterance);
          setVoiceEnabled(true);
        } catch {
          stopVoice();
          setVoiceFailed(true);
        }
      }
    } finally {
      if (!callEnded.current) setVoiceBusy(false);
    }
  }

  // Deadline-based, so a throttled timer cannot stretch the delay.
  useEffect(() => {
    if (phase !== 'waiting') return undefined;
    const id = setInterval(() => {
      const left = Math.ceil((deadline.current - Date.now()) / 1000);
      if (left <= 0) setPhase('incoming');
      else setRemaining(left);
    }, 200);
    return () => clearInterval(id);
  }, [phase]);

  useEffect(() => {
    if (phase !== 'incoming' || muted) { stopRingtone(); return undefined; }
    let alive = true;
    startRingtone().then((ok) => { if (alive) setBlocked(!ok); });
    return () => { alive = false; stopRingtone(); };
  }, [phase, muted, ringAttempt]);

  useEffect(() => {
    if (phase !== 'active') return undefined;
    const id = setInterval(() => setElapsed(Math.floor((Date.now() - answeredAt.current) / 1000)), 250);
    return () => clearInterval(id);
  }, [phase]);

  useEffect(() => {
    callEnded.current = false;
    return () => {
      callEnded.current = true;
      clearAudio();
    };
  }, []);

  function toggleRingtone() {
    if (blocked || muted) prime();
    if (blocked) {
      setBlocked(false);
      setRingAttempt((attempt) => attempt + 1);
    } else {
      if (!muted) stopRingtone();
      setMuted(!muted);
    }
  }

  function clearAudio() {
    const speech = speechRef.current;
    if (speech) {
      speechRef.current = null;
      speech.onend = null;
      speech.onerror = null;
      window.speechSynthesis.cancel();
    }
    const audio = audioRef.current;
    if (!audio) return;
    audioRef.current = null;
    audio.pause();
    audio.onended = null;
    audio.onerror = null;
    URL.revokeObjectURL(audio.src);
  }

  function stopVoice() {
    voiceRequested.current = false;
    setVoiceEnabled(false);
    clearAudio();
  }

  const leave = () => {
    callEnded.current = true;
    stopRingtone();
    clearAudio();
    if (phase === 'active' && !state?.active && !completionLogged.current) {
      completionLogged.current = true;
      recordActivity('fake_call_completed', load('country', null));
    }
    if (state?.from === '/') quickExit();
    else navigate(state?.from || '/home', { replace: true });
  };

  return (
    <div className={`phone ${phase}`} data-testid={`call-${phase}`}>
      <div className="phone-top"><QuickExit /></div>
      {phase === 'waiting' ? (
        <div className="phone-wait">
          <p>{t('fake.waiting')} · {remaining}s</p>
          <button type="button" className="phone-text-btn" onClick={leave}>{t('common.cancel')}</button>
        </div>
      ) : (
        <>
          <div className="phone-id">
            <span className="avatar"><CallerIcon size={44} aria-hidden="true" /></span>
            <h1>{caller}</h1>
            <p role="status">{phase === 'incoming' ? t('fake.incoming') : <span data-testid="call-timer">{clock(elapsed)}</span>}</p>
          </div>
          {phase === 'active' && (
            <div className="phone-prompts">
              <details className="phone-call-options">
                <summary><MessageSquare aria-hidden="true" /><span>{t('fake.prompts')}</span></summary>
                <p>{t(`fake.prompt${PROMPTS[prompt]}`)}</p>
                <button type="button" className="phone-text-btn" onClick={() => setPrompt((current) => (current + 1) % PROMPTS.length)}>{t('fake.next')}</button>
              </details>
              <details className="phone-call-options">
                <summary><Volume2 aria-hidden="true" /><span>{t('fake.voice')}</span></summary>
                <button type="button" className="phone-text-btn" disabled={voiceBusy} onClick={voiceEnabled ? stopVoice : playVoice}>
                  {voiceEnabled ? <VolumeX size={18} aria-hidden="true" /> : <Volume2 size={18} aria-hidden="true" />}
                  {t(voiceEnabled ? 'fake.stopAudio' : voiceBusy ? 'fake.thinking' : 'fake.playVoice')}
                </button>
                {voiceFailed && <small role="status">{t('fake.voiceFallback')}</small>}
              </details>
            </div>
          )}
          {phase === 'incoming' && (
            <div className="phone-sound">
              <button type="button" className="phone-text-btn" onClick={toggleRingtone}>
                {muted || blocked ? <Volume2 size={18} aria-hidden="true" /> : <VolumeX size={18} aria-hidden="true" />}
                {t(muted || blocked ? 'fake.ringOn' : 'fake.ringMute')}
              </button>
              {blocked && !muted && <p>{t('fake.soundBlocked')}</p>}
            </div>
          )}
          <div className="phone-actions">
            {phase === 'incoming' ? (
              <>
                <button type="button" className="round decline" onClick={leave}><PhoneOff aria-hidden="true" /><span>{t('fake.decline')}</span></button>
                <button type="button" className="round answer" onClick={() => { stopRingtone(); answeredAt.current = Date.now(); setPhase('active'); }}><Phone aria-hidden="true" /><span>{t('fake.answer')}</span></button>
              </>
            ) : (
              <button type="button" className="round decline" onClick={leave}><PhoneOff aria-hidden="true" /><span>{t('fake.end')}</span></button>
            )}
          </div>
        </>
      )}
      <small className="phone-mark">{t('fake.simulated')}</small>
    </div>
  );
}
