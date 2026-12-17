const num = (v, d) => (Number.isFinite(Number(v)) && v !== '' && v !== undefined ? Number(v) : d);

export const env = {
  production: process.env.NODE_ENV === 'production',
  demoMode: process.env.DEMO_MODE === 'true',
  port: num(process.env.PORT, 4000),
  trustProxy: num(process.env.TRUST_PROXY, 0),
  sessionHours: num(process.env.SESSION_HOURS, 8),
  ollamaBaseUrl: process.env.OLLAMA_BASE_URL?.trim()
    || (process.env.NODE_ENV === 'production' ? '' : 'http://127.0.0.1:11434'),
  ollamaModel: process.env.OLLAMA_MODEL || 'qwen3:8b',
  groqApiKey: process.env.GROQ_API_KEY?.trim() || '',
  groqModel: process.env.GROQ_MODEL || 'openai/gpt-oss-120b',
  openaiApiKey: process.env.OPENAI_API_KEY || '',
  openaiModel: process.env.OPENAI_MODEL || 'gpt-6.2-sol',
  openaiTtsModel: process.env.OPENAI_TTS_MODEL || 'gpt-4o-mini-tts',
  openaiTranscriptionModel: process.env.OPENAI_TRANSCRIPTION_MODEL || 'gpt-transcribe',
  corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:5173').split(',').map((s) => s.trim()).filter(Boolean),
  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: num(process.env.DB_PORT, 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'nora',
    ssl: process.env.DB_SSL === 'true' || process.env.DB_SSL_CA
      ? { ca: process.env.DB_SSL_CA || undefined, rejectUnauthorized: true, verifyIdentity: true }
      : undefined,
  },
};

if (env.production && !env.demoMode && (!env.db.password || env.db.user === 'root')) {
  throw new Error('Production requires a non-root DB_USER with a DB_PASSWORD.');
}
