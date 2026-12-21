export interface Identity { access_token: string; learner_no: string; display_name: string; email: string }
const KEY = 'englishlearn:identity';
export const identity = (): Identity | null => wx.getStorageSync(KEY) || null;
export const token = (): string => identity()?.access_token || '';
export function saveIdentity(value: Identity): void { wx.setStorageSync(KEY, value); }
export function logout(): void {
  wx.removeStorageSync(KEY);
  // No account data, drafts, transcripts or provider secrets are persisted locally.
}
export function requireLogin(): boolean {
  if (token()) return true;
  wx.reLaunch({ url: '/pages/auth/index' });
  return false;
}
