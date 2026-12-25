import { DOCUMENT_CSS } from './core/documents';

export function download(name: string, content: Blob | string, type = 'text/plain') {
  const url = URL.createObjectURL(typeof content === 'string' ? new Blob([content], { type: `${type};charset=utf-8` }) : content);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function downloadCanvas(name: string, canvas: HTMLCanvasElement) {
  canvas.toBlob((blob) => blob && download(name, blob), 'image/png');
}

/** File-name-safe version of the image's name, without its extension. */
export const baseName = (imageName: string) =>
  imageName.replace(/\.[^.]+$/, '').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'picture';

/** Prints markup in place of the app, using styles that swap the two only on paper. */
export async function printHtml(title: string, body: string) {
  let root = document.getElementById('print-root');
  if (!root) {
    root = document.createElement('div');
    root.id = 'print-root';
    root.className = 'sheet';
    const style = document.createElement('style');
    style.textContent = `#print-root{display:none}@media print{body.printing>*{display:none!important}body.printing>#print-root{display:block!important}}${DOCUMENT_CSS}`;
    document.head.append(style);
    document.body.append(root);
  }
  root.innerHTML = body;
  await Promise.all([...root.querySelectorAll('img')].map((img) => img.decode().catch(() => {})));
  const previousTitle = document.title;
  document.title = title; // Browsers suggest this as the PDF file name.
  document.body.classList.add('printing');
  // iOS returns from print() and fires afterprint before it has captured the page, so wait until
  // the person is back using the app.
  const restore = () => {
    document.title = previousTitle;
    document.body.classList.remove('printing');
    removeEventListener('pointerdown', restore, true);
    removeEventListener('keydown', restore, true);
  };
  addEventListener('pointerdown', restore, true);
  addEventListener('keydown', restore, true);
  window.print();
}
