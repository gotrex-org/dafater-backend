import { createHash, randomBytes, timingSafeEqual } from 'crypto';
import { normName } from '../push/resolve-watchers';
import { MCP_USERS } from './mcp.config';

const CLAUDE_CALLBACK = 'https://claude.ai/api/mcp/auth_callback';

/** الكود يُرسل إلى Claude فقط: الموقع والتطبيق، أو Claude Code على نفس الجهاز. */
export function redirectAllowed(uri: unknown): uri is string {
  if (typeof uri !== 'string') return false;
  if (uri === CLAUDE_CALLBACK) return true;
  return /^http:\/\/(localhost|127\.0\.0\.1):\d{1,5}\/callback$/.test(uri);
}

export const sha256 = (v: string) => createHash('sha256').update(v).digest('hex');
export const secret = () => randomBytes(32).toString('base64url');

/** PKCE ‏S256 فقط. */
export function pkceMatches(verifier: unknown, challenge: string): boolean {
  if (typeof verifier !== 'string' || !/^[A-Za-z0-9\-._~]{43,128}$/.test(verifier)) return false;
  const a = createHash('sha256').update(verifier).digest('base64url');
  return a.length === challenge.length && timingSafeEqual(Buffer.from(a), Buffer.from(challenge));
}

export interface NamedUser { id: number; name: string; role: string }

/** اسم يطابق أكثر من مستخدم لا يُربط، ولا نخمّن. وحساب العميل لا يُربط أبداً: الأدوات كلها لبيانات الشركة. */
export function mcpAllowed(userId: number, users: NamedUser[], list = MCP_USERS): boolean {
  const user = users.find((u) => u.id === userId);
  if (!user || user.role !== 'STAFF') return false;
  const name = normName(user.name);
  return list.some((n) => normName(n) === name) && users.filter((u) => normName(u.name) === name).length === 1;
}
