// 온라인: 회원가입·로그인, 계정 저장 (Supabase). config.js가 비어 있으면 아무것도 안 함
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

export const ON = { enabled: !!(SUPABASE_URL && SUPABASE_KEY), sb: null, user: null, name: '', owner: false };
export const ID_RULE = /^[가-힣a-zA-Z0-9_]{2,8}$/;

let ready = null;
export function initOnline() {
  if (!ON.enabled) return Promise.resolve();
  ready = ready || (async () => {
    const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm');
    // 자동 로그인 안 함 (사용자): 로그인 정보를 브라우저에 남기지 않아서 게임에 들어올 때마다 로그인 창이 뜸
    try { for (const k of Object.keys(localStorage)) if (/^sb-.*-auth-token/.test(k)) localStorage.removeItem(k); } catch { /* 무시 */ }
    ON.sb = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false, autoRefreshToken: true } });
  })();
  return ready;
}

// 아이디 → 내부용 이메일 주소 (한글 아이디도 되게 글자를 숫자로 바꿈. 메일은 안 보냄)
const toEmail = (id) => 'u' + [...new TextEncoder().encode(id.toLowerCase())].map(b => b.toString(16).padStart(2, '0')).join('') + '@players.namugeom.com';

function korean(err) {
  const m = (err && err.message) || String(err);
  if (/already registered|already exists|Database error saving/i.test(m)) return '이미 있는 아이디예요';
  if (/Invalid login/i.test(m)) return '아이디나 비밀번호가 틀렸어요';
  if (/Password should be|password.*characters/i.test(m)) return '비밀번호는 6글자 이상이어야 해요';
  if (/rate limit|too many/i.test(m)) return '너무 자주 시도했어요. 잠시 뒤에 다시 해 주세요';
  if (/not confirmed/i.test(m)) return '서버 설정에서 이메일 확인(Confirm email)을 꺼야 해요';
  if (/Failed to fetch|NetworkError/i.test(m)) return '서버에 연결하지 못했어요. 인터넷을 확인해 주세요';
  return '문제가 생겼어요: ' + m;
}

export async function signUp(id, pw) {
  if (!ID_RULE.test(id)) return '아이디는 한글·영어·숫자 2~8글자로 해 주세요';
  if (pw.length < 6) return '비밀번호는 6글자 이상이어야 해요';
  await initOnline();
  const { data: taken } = await ON.sb.from('profiles').select('id').eq('username', id).maybeSingle();
  if (taken) return '이미 있는 아이디예요';
  const { data, error } = await ON.sb.auth.signUp({ email: toEmail(id), password: pw, options: { data: { username: id } } });
  if (error) return korean(error);
  if (!data.session) return '서버 설정에서 이메일 확인(Confirm email)을 꺼야 해요';
  await afterLogin(data.user);
  return null;
}

export async function signIn(id, pw) {
  if (!id || !pw) return '아이디와 비밀번호를 넣어 주세요';
  await initOnline();
  const { data, error } = await ON.sb.auth.signInWithPassword({ email: toEmail(id), password: pw });
  if (error) return korean(error);
  await afterLogin(data.user);
  return null;
}

export async function signOut() {
  await flushCloud();
  if (ON.sb) await ON.sb.auth.signOut();
  ON.user = null; ON.name = ''; ON.owner = false;
}

async function afterLogin(user) {
  ON.user = user;
  const { data } = await ON.sb.from('profiles').select('username,is_owner').eq('id', user.id).maybeSingle();
  ON.name = (data && data.username) || user.user_metadata?.username || '';
  ON.owner = !!(data && data.is_owner);
}

// ---------- 계정 저장 ----------
export async function cloudLoad() {
  if (!ON.user) return null;
  const { data, error } = await ON.sb.from('saves').select('data').eq('user_id', ON.user.id).maybeSingle();
  if (error) { console.warn('계정 저장을 못 읽었어요', error); return null; }
  return data ? data.data : null;
}

let pending = null, timer = 0;
export function cloudSave(data) {
  if (!ON.user) return;
  pending = data;
  if (!timer) timer = setTimeout(flushCloud, 4000); // 너무 자주 보내지 않게 4초에 한 번
}
export async function flushCloud() {
  clearTimeout(timer); timer = 0;
  if (!pending || !ON.user) return;
  const data = pending; pending = null;
  const { error } = await ON.sb.from('saves').upsert({ user_id: ON.user.id, data, updated_at: new Date().toISOString() });
  if (error) console.warn('계정 저장을 못 했어요', error);
}

// 계정 삭제: 서버에서 계정·저장·올린 거래가 다 지워짐 (비밀번호를 한 번 더 확인)
export async function deleteAccount(pw) {
  if (!ON.user) return '로그인해 주세요';
  const { error: e1 } = await ON.sb.auth.signInWithPassword({ email: ON.user.email, password: pw });
  if (e1) return '비밀번호가 틀렸어요';
  pending = null; clearTimeout(timer); timer = 0;
  const { error } = await ON.sb.rpc('delete_me');
  if (error) { console.warn(error); return '계정을 지우지 못했어요: ' + error.message; }
  try { localStorage.removeItem('rpg-save-v1:' + ON.user.id); } catch { /* 무시 */ }
  await ON.sb.auth.signOut().catch(() => {});
  ON.user = null; ON.name = ''; ON.owner = false;
  return null;
}
