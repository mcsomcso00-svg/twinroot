// Small helpers for building HTML.
export function el(tag: string, cls = '', text = ''): HTMLElement {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text) node.textContent = text;
  return node;
}

export function picture(src: string, cls = 'icon'): HTMLImageElement {
  const img = document.createElement('img');
  img.className = cls;
  if (src) img.src = src;
  img.alt = '';
  img.draggable = false;
  return img;
}

export function button(label: string, act: (b: HTMLButtonElement) => void, cls = ''): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = cls;
  b.textContent = label;
  b.addEventListener('click', () => act(b));
  return b;
}

/** Changes text only when it is different, so nothing is laid out again for no reason. */
export function put(node: HTMLElement, value: string) {
  if (node.textContent !== value) node.textContent = value;
}
export function source(img: HTMLImageElement, src: string) {
  if (img.dataset.src !== src) { img.dataset.src = src; img.src = src; }
}
