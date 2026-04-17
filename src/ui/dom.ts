// Tiny DOM helpers to avoid a framework.
type Attrs = Record<string, string | number | boolean | ((ev: Event) => void) | undefined | null>;

export const h = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Attrs = {},
  ...children: (Node | string | null | undefined | false)[]
): HTMLElementTagNameMap[K] => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith("on") && typeof v === "function") {
      el.addEventListener(k.slice(2).toLowerCase(), v);
    } else if (k === "class") {
      el.className = String(v);
    } else if (k === "html") {
      el.innerHTML = String(v);
    } else {
      el.setAttribute(k, String(v));
    }
  }
  for (const child of children) {
    if (child === undefined || child === null || child === false) continue;
    if (typeof child === "string") el.appendChild(document.createTextNode(child));
    else el.appendChild(child);
  }
  return el;
};

export const mount = (root: HTMLElement, ...children: (Node | null | undefined)[]) => {
  root.textContent = "";
  for (const c of children) if (c) root.appendChild(c);
};

export const clear = (root: HTMLElement) => {
  root.textContent = "";
};

export const toast = (message: string) => {
  const t = h("div", { class: "toast" }, message);
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2600);
};
