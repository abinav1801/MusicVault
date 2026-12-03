const fs = require('fs');
const path = require('path');

function loadEnv(filePath) {
  const env = {};
  if (!fs.existsSync(filePath)) return env;
  const content = fs.readFileSync(filePath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    const val = line.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
    env[key] = val;
  }
  return env;
}

const fileEnv = loadEnv(path.join(__dirname, '.env'));

module.exports = ({ config }) => ({
  ...config,
  extra: {
    ...(config.extra || {}),
    supabaseUrl: process.env.SUPABASE_URL || fileEnv.SUPABASE_URL || '',
    supabaseAnonKey: process.env.SUPABASE_ANON_KEY || fileEnv.SUPABASE_ANON_KEY || '',
    apiUrl: process.env.API_URL || fileEnv.API_URL || '',
  },
});
