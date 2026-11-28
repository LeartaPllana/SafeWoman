import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Phone, PhoneOff, User, Volume2, VolumeX, Mic, Square } from 'lucide-react';
import { Screen, QuickExit } from '../ui.jsx';
import { usePrivate } from '../PrivateContext.jsx';
import { useI18n } from '../../i18n/index.jsx';
import { startRingtone, stopRingtone } from '../../lib/ringtone.js';
import { recordActivity } from '../../lib/activity.js';
import { load, save } from '../../lib/storage.js';
import { api } from '../../lib/api.js';

const CALLERS = ['mom', 'sister', 'friend', 'brother', 'family'];
const PROMPTS = [1, 2, 3, 4, 5];
const VOICE_LANG = { sq: 'sq-AL', mk: 'mk-MK', bcms: 'bs-BA' };

function speakPhrase(text, lang, onError) {
  if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) return false;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = VOICE_LANG[lang] || 'en-US';
    utterance.rate = 0.94;
    utterance.onerror = onError;
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}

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
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const { state } = useLocation();
  const { fakePrefs } = usePrivate();
  const delay = [5, 10].includes(state?.delay) ? state.delay : 0;
  const [phase, setPhase] = useState(delay ? 'waiting' : 'incoming');
  const [remaining, setRemaining] = useState(delay);
  const [muted, setMuted] = useState(!fakePrefs.sound);
  const [blocked, setBlocked] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [prompt, setPrompt] = useState(0);
  const [voiceFailed, setVoiceFailed] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [aiEnabled, setAiEnabled] = useState(false);
  const [recording, setRecording] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiMessage, setAiMessage] = useState('');
  const recorder = useRef(null);
  const audioRef = useRef(null);
  const callEnded = useRef(false);
  const aiMessages = useRef([]);
  const completionLogged = useRef(false);
  const deadline = useRef(Date.now() + delay * 1000);
  const answeredAt = useRef(0);
  const caller = fakePrefs.custom.trim() || t(`fake.caller.${fakePrefs.caller}`);

  async function toggleMic() {
    if (recording) { recorder.current?.stop(); setRecording(false); return; }
    if (!aiEnabled || !navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { setAiMessage(t('fake.aiUnavailable')); return; }
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks = [];
      const rec = new MediaRecorder(stream); recorder.current = rec;
      rec.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
      rec.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop()); setRecording(false);
        if (callEnded.current) return;
        setAiBusy(true);
        try {
          const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
          const tr = await fetch(`/api/ai/speech-to-text?consent=true&lang=${encodeURIComponent(lang)}`, { method: 'POST', credentials: 'same-origin', headers: { 'X-Requested-With': 'nora-admin', 'Content-Type': blob.type }, body: blob });
          const transcript = await tr.json();
          if (!tr.ok || !transcript.data?.text) throw new Error('transcription');
          const next = [...aiMessages.current, { role: 'user', content: transcript.data.text.slice(0, 1600) }].slice(-12);
          const answer = await api('/ai/fake-call', { method: 'POST', body: { consent: true, country_id: Number(load('country', 3)), lang, messages: next } });
          aiMessages.current = [...next, { role: 'assistant', content: answer.data.text }].slice(-12);
          setAiMessage(answer.data.text);
          if (voiceEnabled) {
            const audioResponse = await fetch('/api/ai/text-to-speech', { method: 'POST', credentials: 'same-origin', headers: { 'X-Requested-With': 'nora-admin', 'Content-Type': 'application/json' }, body: JSON.stringify({ consent: true, lang, text: answer.data.text }) });
            if (audioResponse.ok) {
              const audio = new Audio(URL.createObjectURL(await audioResponse.blob()));
              audioRef.current = audio;
              audio.onended = () => { URL.revokeObjectURL(audio.src); audioRef.current = null; };
              await audio.play();
            }
          }
        } catch { setAiMessage(t('fake.aiUnavailable')); }
        finally { setAiBusy(false); }
      };
      rec.start(); setRecording(true);
      window.setTimeout(() => { if (rec.state === 'recording') rec.stop(); }, 10000);
    } catch { stream?.getTracks().forEach((track) => track.stop()); setAiMessage(t('fake.aiUnavailable')); }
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
    startRingtone().then((ok) => {
      if (!alive) stopRingtone();
      else setBlocked(!ok);
    });
    return () => { alive = false; stopRingtone(); };
  }, [phase, muted]);

  useEffect(() => {
    if (phase !== 'active') return undefined;
    const id = setInterval(() => setElapsed(Math.floor((Date.now() - answeredAt.current) / 1000)), 250);
    return () => clearInterval(id);
  }, [phase]);

  useEffect(() => {
    if (phase !== 'active' || voiceEnabled) return undefined;
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    return undefined;
  }, [phase, voiceEnabled]);

  const leave = () => {
    callEnded.current = true;
    stopRingtone();
    if (recorder.current?.state === 'recording') recorder.current.stop();
    if (audioRef.current) { audioRef.current.pause(); URL.revokeObjectURL(audioRef.current.src); audioRef.current = null; }
    if (phase === 'active' && !completionLogged.current) {
      completionLogged.current = true;
      recordActivity('fake_call_completed', load('country', null));
    }
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    navigate(state?.from || '/home', { replace: true });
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
            <span className="avatar"><User size={56} aria-hidden="true" /></span>
            <h1>{caller}</h1>
            <p role="status">{phase === 'incoming' ? t('fake.incoming') : <span data-testid="call-timer">{clock(elapsed)}</span>}</p>
          </div>
          {phase === 'active' && (
            <div className="phone-prompts">
              <small>{t('fake.prompts')}</small>
              <p>{t(`fake.prompt${PROMPTS[prompt]}`)}</p>
              <div className="row">
                <button type="button" className="phone-text-btn" onClick={() => setPrompt((prompt + 1) % PROMPTS.length)}>{t('fake.next')}</button>
                <button type="button" className="phone-text-btn" onClick={() => {
                  if (!voiceEnabled) setVoiceEnabled(true);
                  if (!speakPhrase(t(`fake.prompt${PROMPTS[prompt]}`), lang, () => setVoiceFailed(true))) setVoiceFailed(true);
                }}>{voiceEnabled ? t('fake.voiceNotice') : t('fake.unmute')}</button>
                {voiceEnabled && <button type="button" className="phone-text-btn" onClick={() => { setVoiceEnabled(false); if ('speechSynthesis' in window) window.speechSynthesis.cancel(); }}><VolumeX size={18} aria-hidden="true" /> {t('fake.mute')}</button>}
              </div>
              {aiEnabled ? (
                <div className="row">
                  <button type="button" className="phone-text-btn" disabled={aiBusy} onClick={toggleMic}>{recording ? <Square size={16} /> : <Mic size={16} />} {recording ? t('fake.stopRecording') : aiBusy ? t('fake.thinking') : t('fake.talk')}</button>
                  <button type="button" className="phone-text-btn" onClick={() => { setVoiceEnabled(!voiceEnabled); if (!voiceEnabled) setAiMessage(t('fake.voiceEnabled')); if ('speechSynthesis' in window) window.speechSynthesis.cancel(); }}>{voiceEnabled ? t('fake.mute') : t('fake.voiceEnabled')}</button>
                  {voiceEnabled && audioRef.current && <button type="button" className="phone-text-btn" onClick={() => { audioRef.current?.pause(); audioRef.current = null; }}><VolumeX size={16} /> {t('fake.stopAudio')}</button>}
                </div>
              ) : <button type="button" className="phone-text-btn" onClick={() => { setAiEnabled(true); setAiMessage(t('fake.aiConsentNotice')); }}>{t('fake.enableAi')}</button>}
              {aiMessage && <p role="status">{aiMessage}</p>}
              <small>{voiceFailed ? t('fake.voiceFallback') : t('fake.voiceNotice')}</small>
            </div>
          )}
          {phase === 'incoming' && (
            <div className="phone-sound">
              <button type="button" className="phone-text-btn" onClick={() => { setBlocked(false); setMuted(!muted); }}>
                {muted ? <VolumeX size={18} aria-hidden="true" /> : <Volume2 size={18} aria-hidden="true" />} {t(muted ? 'fake.unmute' : 'fake.mute')}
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
