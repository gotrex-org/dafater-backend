import type { Row } from '../receive/chat-message';

// كل ما يعتمد على شكل صفحة واتساب ويب في هذا الملف. إذا غيّروا الصفحة فالتعديل هنا فقط.
export const PAGE = {
  chats: '#pane-side',
  qr: '[data-ref]',
  search: '#side [role=textbox], #side input',
  title: '#pane-side span[title]',
  main: '#main',
  header: '#main header',
  message: '#main [data-id]',
};

/** يعمل داخل الصفحة: رسائل المحادثة المفتوحة الظاهرة الآن، من الأقدم إلى الأحدث. */
export function readRows(): Row[] {
  const say = (el: Element | null | undefined): string | null => {
    if (!el) return null;
    const c = el.cloneNode(true) as Element;
    c.querySelectorAll('img[alt]').forEach((i) => i.replaceWith(i.getAttribute('alt') ?? '')); // الإيموجي صور
    c.querySelectorAll('br').forEach((b) => b.replaceWith('\n'));
    return c.textContent?.trim() || null;
  };
  return [...document.querySelectorAll('#main [data-id]')].filter((e) => !e.parentElement?.closest('[data-id]')).flatMap((e) => {
    const parts = e.getAttribute('data-id')!.split('_');
    const icons = [...e.querySelectorAll('[data-icon]')].map((x) => x.getAttribute('data-icon') ?? '').join(' ');
    const texts = e.querySelectorAll('.selectable-text.copyable-text, [data-testid=selectable-text]');
    const picture = [...e.querySelectorAll<HTMLImageElement>('img')].some((i) => /^(blob|data):/.test(i.src) && i.clientWidth > 90);
    const revoked = /recalled/.test(icons);
    const file = e.querySelector('[data-icon^=document], [data-icon*=doc-]') ? e.querySelector('span[title], [title]')?.getAttribute('title') ?? null : null;
    const text = revoked ? null : say(texts[texts.length - 1]);
    const type = revoked ? 'text' : /ptt|audio-play|audio-file/.test(icons) ? 'audio' : file || /document/.test(icons) ? 'document' : /media-play|video|gif/.test(icons) ? 'video' : picture || /media-download/.test(icons) ? 'image' : 'text';
    if (type === 'text' && !text && !revoked) return []; // إشعار نظام
    const times = (e as HTMLElement).innerText.match(/\d{1,2}:\d{2}(\s?[AaPp]\.?[Mm]|\s?[صم])?/g);
    return [{
      id: parts.length >= 3 ? parts[2] : parts[0], pre: e.querySelector('[data-pre-plain-text]')?.getAttribute('data-pre-plain-text') ?? null,
      time: times?.[times.length - 1] ?? null, sender: e.querySelector('[data-testid=author], span[aria-label$=":"]')?.textContent?.trim().replace(/:$/, '') || null,
      fromMe: parts[0] === 'true' || !!e.querySelector('.message-out') || e.classList.contains('message-out'), type, text, revoked, edited: false, fileName: file,
    }];
  });
}

/** يعمل داخل الصفحة: جروب، أو شخص، أو غير معروف. */
export function chatKind(): 'group' | 'person' | 'unknown' {
  const ids = [...document.querySelectorAll('#main [data-id]')].map((e) => e.getAttribute('data-id') ?? '');
  if (ids.some((i) => i.includes('@g.us'))) return 'group';
  if (ids.some((i) => /@(c\.us|lid)$/.test(i.split('_')[1] ?? ''))) return 'person';
  // أسماء الأعضاء تحت اسم الجروب
  return /[,،]/.test([...document.querySelectorAll('#main header span[title]')].slice(1).map((e) => e.getAttribute('title')).join('|')) ? 'group' : 'unknown';
}
