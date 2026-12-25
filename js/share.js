// 저장·복사·공유. 브라우저마다 되는 방법이 달라 차례로 시도한다.

const ua = navigator.userAgent;
export const env = {
  kakao: /KAKAOTALK/i.test(ua),
  inapp: /KAKAOTALK|NAVER\(inapp|DaumApps|\bLine\/|FBAN|FBAV|Instagram|; wv\)/i.test(ua),
  ios: /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1),
};

const canShareFile = (file) => {
  try { return !!navigator.canShare && navigator.canShare({ files: [file] }); } catch { return false; }
};

/** 결과: 'shared' | 'downloaded' | 'cancelled' | 'manual'(직접 길게 눌러 저장해야 함) */
export async function saveImage(file, url) {
  // 아이폰은 공유 창의 '이미지 저장'이 사진 앱으로 바로 들어간다.
  if (env.ios && canShareFile(file)) {
    try { await navigator.share({ files: [file] }); return 'shared'; } catch (e) {
      if (e.name === 'AbortError') return 'cancelled';
    }
  }
  if (env.inapp || env.ios) return 'manual';
  const a = document.createElement('a');
  a.href = url; a.download = file.name;
  document.body.appendChild(a); a.click(); a.remove();
  return 'downloaded';
}

export async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text); return true; }
  } catch { /* 아래 방법으로 */ }
  const t = document.createElement('textarea');
  t.value = text; t.readOnly = true;
  t.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px';
  document.body.appendChild(t);
  t.select(); t.setSelectionRange(0, text.length);
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { ok = false; }
  t.remove();
  return ok;
}

/** 결과: 'shared' | 'cancelled' | 'unsupported' */
export async function shareChart(file, title, text) {
  const tries = [];
  if (canShareFile(file)) tries.push({ files: [file], title });
  if (navigator.share) tries.push({ title, text });
  for (const data of tries) {
    try { await navigator.share(data); return 'shared'; } catch (e) {
      if (e.name === 'AbortError') return 'cancelled';
    }
  }
  return 'unsupported';
}

export function openInBrowser() {
  location.href = `kakaotalk://web/openExternal?url=${encodeURIComponent(location.href)}`;
}
