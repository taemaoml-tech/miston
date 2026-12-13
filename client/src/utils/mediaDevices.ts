type InputKind = 'audioinput' | 'videoinput';

const storageKeys: Record<InputKind, string> = {
  audioinput: 'miston.call.audioDevice',
  videoinput: 'miston.call.videoDevice',
};

export function getCallDeviceId(kind: InputKind): string | null {
  try { return localStorage.getItem(storageKeys[kind]); } catch { return null; }
}

export function getAutoLoadVideo(): boolean {
  try { return localStorage.getItem('miston.autoLoadVideo') !== 'false'; } catch { return true; }
}

export function setAutoLoadVideo(enabled: boolean): void {
  try { localStorage.setItem('miston.autoLoadVideo', String(enabled)); } catch { /* Storage can be unavailable in restricted browser contexts. */ }
}
