if (!window.__markerLoaded) {
  window.__markerLoaded = true;
  initMarker();
}

function initMarker() {
  const PALETTE = [
    ['lemon', '#ffe066'],
    ['blue', '#74c0fc'],
    ['rose', '#faa2c1'],
    ['mint', '#8ce99a'],
    ['peach', '#ffc078'],
    ['lilac', '#d0bfff'],
  ];
  const COLOR = Object.fromEntries(PALETTE);
  const MARK = 'mk-hl';

  let active = false;
  let recent = ['lemon', 'blue'];
  let opId = 0;
  let popupHost = null;
  let popupAnchor = null;
  let popupIsSelection = false;
  let panelHost = null;
  let panelOpen = false;

  const CSS = `
    :host { all: initial; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    .row { display: flex; align-items: center; gap: 8px; padding: 6px 8px;
      background: var(--mk-bg); color: var(--mk-fg); border: 1px solid var(--mk-bd);
      border-radius: 8px; box-shadow: 0 4px 16px rgba(0,0,0,.18);
      font: 13px/1.4 system-ui, -apple-system, "Segoe UI", sans-serif; }
    .sw { width: 18px; height: 18px; border-radius: 50%; cursor: pointer;
      border: 1px solid rgba(0,0,0,.28); flex: none; }
    .sw.cur { box-shadow: 0 0 0 2px var(--mk-acc); }
    .sw:hover { transform: scale(1.12); }
    .sw.more { display: flex; align-items: center; justify-content: center;
      gap: 2px; padding: 0; }
    .sw.more span { width: 3px; height: 3px; border-radius: 50%;
      background: var(--mk-fg); }
    button { font: inherit; color: inherit; background: none; border: none;
      cursor: pointer; padding: 2px 7px; border-radius: 5px; white-space: nowrap; }
    button:hover { background: var(--mk-hover); }
    .panel { display: flex; flex-direction: column; width: 320px; max-height: 70vh;
      background: var(--mk-bg); color: var(--mk-fg); border: 1px solid var(--mk-bd);
      border-radius: 10px; box-shadow: 0 8px 28px rgba(0,0,0,.22); overflow: hidden;
      font: 13px/1.45 system-ui, -apple-system, "Segoe UI", sans-serif; }
    .hd { display: flex; align-items: center; justify-content: space-between;
      padding: 9px 12px; border-bottom: 1px solid var(--mk-bd); font-weight: 600; }
    .hd button { font-size: 15px; line-height: 1; padding: 1px 6px; }
    .list { overflow-y: auto; padding: 6px 12px; flex: 1; user-select: text; }
    .item { display: flex; gap: 8px; padding: 6px 0; align-items: baseline; }
    .item + .item { border-top: 1px solid var(--mk-bd2); }
    .dot { width: 9px; height: 9px; border-radius: 50%; flex: none;
      position: relative; top: -1px; }
    .q { user-select: text; cursor: text; }
    .empty { padding: 14px 12px; opacity: .6; }
    .ft { display: flex; gap: 6px; padding: 8px 12px; border-top: 1px solid var(--mk-bd); }
    .ft button { border: 1px solid var(--mk-bd); padding: 4px 10px; border-radius: 6px; }
    .ft button:hover { background: var(--mk-hover); }
    :host { --mk-bg: #ffffff; --mk-fg: #222228; --mk-bd: #d9d9de;
      --mk-bd2: #ececef; --mk-hover: rgba(0,0,0,.06); --mk-acc: #4a9eff; }
    @media (prefers-color-scheme: dark) {
      :host { --mk-bg: #26262b; --mk-fg: #e9e9ec; --mk-bd: #3f3f46;
        --mk-bd2: #34343a; --mk-hover: rgba(255,255,255,.08); --mk-acc: #6fb2ff; }
    }`;

  function host(css, styles) {
    const h = document.createElement('div');
    h.dataset.marker = '1';
    Object.assign(h.style, styles);
    const root = h.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = css;
    root.appendChild(style);
    document.documentElement.appendChild(h);
    return { h, root };
  }

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  function swatch(name, extraCls) {
    const s = el('button', 'sw' + (extraCls ? ' ' + extraCls : ''));
    s.style.backgroundColor = COLOR[name];
    s.title = name;
    return s;
  }

  // ---------- popup ----------

  function dismissPopup() {
    popupHost?.remove();
    popupHost = null;
    popupAnchor = null;
    popupIsSelection = false;
  }

  function positionPopup(h, rect) {
    const w = h.offsetWidth;
    const hh = h.offsetHeight;
    let x = rect.left + rect.width / 2 - w / 2;
    x = Math.max(8, Math.min(x, window.innerWidth - w - 8));
    let y = rect.top - hh - 8;
    if (y < 8) y = rect.bottom + 8;
    y = Math.min(y, window.innerHeight - hh - 8);
    h.style.left = x + 'px';
    h.style.top = y + 'px';
  }

  function showPopup(rect, buildMain, anchor, isSelection) {
    dismissPopup();
    const { h, root } = host(CSS, {
      position: 'fixed',
      zIndex: '2147483647',
      left: '0px',
      top: '0px',
    });
    h.addEventListener('mousedown', (e) => e.preventDefault());
    const row = el('div', 'row');
    root.appendChild(row);
    buildMain(row);
    popupHost = h;
    popupAnchor = anchor ?? null;
    popupIsSelection = !!isSelection;
    positionPopup(h, rect);
  }

  function paletteRow(row, onPick, current) {
    row.textContent = '';
    for (const [name] of PALETTE) {
      const s = swatch(name, name === current ? 'cur' : '');
      s.addEventListener('click', () => onPick(name));
      row.appendChild(s);
    }
  }

  function recentRow(row, onPick, current) {
    recent.slice(0, 2).forEach((name) => {
      const s = swatch(name, name === current ? 'cur' : '');
      s.addEventListener('click', () => onPick(name));
      row.appendChild(s);
    });
    const pick = el('button', 'sw more');
    pick.title = 'Pick color';
    pick.append(el('span'), el('span'), el('span'));
    pick.addEventListener('click', () => paletteRow(row, onPick, current));
    row.appendChild(pick);
  }

  function cancelBtn() {
    const b = el('button', '', 'Cancel');
    b.addEventListener('click', dismissPopup);
    return b;
  }

  function copyBtn(getText) {
    const b = el('button', '', 'Copy');
    b.addEventListener('click', () => {
      copyText(getText().replace(/\s+/g, ' ').trim());
      b.textContent = 'Copied';
      setTimeout(() => (b.textContent = 'Copy'), 1200);
    });
    return b;
  }

  function showSelectionPopup(range) {
    const rect = range.getBoundingClientRect();
    showPopup(
      rect,
      (row) => {
        recentRow(
          row,
          (name) => {
            const sel = window.getSelection();
            if (!sel || sel.isCollapsed || sel.rangeCount === 0) {
              dismissPopup();
              return;
            }
            paintRange(sel.getRangeAt(0), name);
            pushRecent(name);
            dismissPopup();
          },
          recent[0]
        );
        row.append(
          copyBtn(() => popupAnchor?.toString() ?? ''),
          cancelBtn()
        );
      },
      range,
      true
    );
  }

  function showMarkPopup(mark) {
    const rect = mark.getBoundingClientRect();
    showPopup(
      rect,
      (row) => {
        recentRow(
          row,
          (name) => {
            sameGroup(mark).forEach((m) => colorMark(m, name));
            pushRecent(name);
            refreshPanel();
            dismissPopup();
          },
          mark.dataset.color
        );
        const remove = el('button', '', 'Remove');
        remove.addEventListener('click', () => {
          sameGroup(mark).forEach(unwrapMark);
          refreshPanel();
          dismissPopup();
        });
        row.append(
          copyBtn(() =>
            sameGroup(mark)
              .map((m) => m.textContent)
              .join('')
          ),
          remove,
          cancelBtn()
        );
      },
      mark,
      false
    );
  }

  function pushRecent(name) {
    recent = [name, ...recent.filter((c) => c !== name)].slice(0, PALETTE.length);
  }

  // ---------- marks ----------

  function colorMark(m, name) {
    m.dataset.color = name;
    m.style.setProperty('background-color', COLOR[name], 'important');
  }

  function makeMark(name, id) {
    const m = document.createElement('mark');
    m.className = MARK;
    m.dataset.mkid = id;
    m.style.setProperty('color', '#1a1a1a', 'important');
    m.style.setProperty('border-radius', '2px', 'important');
    m.style.setProperty('padding', '0 1px', 'important');
    m.style.setProperty('cursor', 'pointer', 'important');
    colorMark(m, name);
    return m;
  }

  function unwrapMark(m) {
    const p = m.parentNode;
    if (!p) return;
    while (m.firstChild) p.insertBefore(m.firstChild, m);
    p.removeChild(m);
    p.normalize();
  }

  function marksIntersecting(range) {
    // Direct hits only — carving must not expand to untouched segments.
    return [...document.querySelectorAll('mark.' + MARK)].filter((m) => {
      try {
        if (!range.intersectsNode(m)) return false;
        const r = document.createRange();
        r.selectNodeContents(m);
        if (r.compareBoundaryPoints(Range.START_TO_START, range) < 0)
          r.setStart(range.startContainer, range.startOffset);
        if (r.compareBoundaryPoints(Range.END_TO_END, range) > 0)
          r.setEnd(range.endContainer, range.endOffset);
        return !r.collapsed;
      } catch {
        return false;
      }
    });
  }

  // ---------- derived highlight identity (ADR 0002) ----------

  const INLINE_DISPLAY = /^(inline|ruby|contents|none$)/;

  function isBreakingElement(el) {
    if (el.tagName === 'BR' || el.tagName === 'HR') return true;
    try {
      return !INLINE_DISPLAY.test(getComputedStyle(el).display);
    } catch {
      return false;
    }
  }

  function betweenRange(a, b) {
    const r = document.createRange();
    r.setStartAfter(a);
    r.setEndBefore(b);
    return r;
  }

  function blockBoundaryBetween(r, a, b) {
    const c = r.commonAncestorContainer;
    const root = c.nodeType === Node.ELEMENT_NODE ? c : c.parentNode;
    if (!root) return false;
    const it = document.createNodeIterator(root, NodeFilter.SHOW_ELEMENT);
    let el;
    while ((el = it.nextNode())) {
      if (el.dataset?.marker) continue;
      // Ancestors of both marks are not separators — a shared <p> is not a
      // boundary; two different <p>s are (each contains only one side).
      if (el.contains(a) && el.contains(b)) continue;
      let hit = false;
      try {
        hit = r.intersectsNode(el);
      } catch {
        /* detached */
      }
      if (hit && isBreakingElement(el)) return true;
    }
    return false;
  }

  // Two marks consecutive in document order form one highlight iff same
  // color, no unhighlighted text between them, and either no block
  // boundary between them or both sides were painted in one act (mkid).
  function connected(a, b) {
    if (a.dataset.color !== b.dataset.color) return false;
    const r = betweenRange(a, b);
    if (r.toString() !== '') return false;
    if (!blockBoundaryBetween(r, a, b)) return true;
    return !!a.dataset.mkid && a.dataset.mkid === b.dataset.mkid;
  }

  function sameGroup(mark) {
    const all = [...document.querySelectorAll('mark.' + MARK)];
    const i = all.indexOf(mark);
    if (i < 0) return [mark];
    let lo = i;
    let hi = i;
    while (lo > 0 && connected(all[lo - 1], all[lo])) lo--;
    while (hi < all.length - 1 && connected(all[hi], all[hi + 1])) hi++;
    return all.slice(lo, hi + 1);
  }

  function groupedMarks() {
    const groups = [];
    let prev = null;
    for (const m of document.querySelectorAll('mark.' + MARK)) {
      const last = groups[groups.length - 1];
      if (last && connected(prev, m)) last.marks.push(m);
      else groups.push({ marks: [m] });
      prev = m;
    }
    return groups;
  }

  // ---------- painting ----------

  function clampRangeToMark(range, m) {
    const r = document.createRange();
    r.selectNodeContents(m);
    if (r.compareBoundaryPoints(Range.START_TO_START, range) < 0)
      r.setStart(range.startContainer, range.startOffset);
    if (r.compareBoundaryPoints(Range.END_TO_END, range) > 0)
      r.setEnd(range.endContainer, range.endOffset);
    return r;
  }

  // Splits the overlapped middle out of m: fringes keep color and mkid,
  // the middle becomes a mark in colorName (mkid assigned later). When the
  // overlap starts at the mark's own start, m itself is repurposed as the
  // middle piece so no node carrying a range boundary is ever detached.
  function carveMark(m, range, colorName) {
    m.normalize();
    const t = m.firstChild;
    if (!t || t.nodeType !== Node.TEXT_NODE || t !== m.lastChild) return null;
    const r = clampRangeToMark(range, m);
    if (r.collapsed) return null;
    const s = r.startContainer === t ? r.startOffset : 0;
    const e = r.endContainer === t ? r.endOffset : t.length;
    if (s >= e) return null;
    const mid = t.splitText(s);
    const rest = mid.splitText(e - s);
    if (rest.length) {
      const tail = m.cloneNode(false);
      tail.appendChild(rest);
      m.parentNode.insertBefore(tail, m.nextSibling);
    }
    if (s === 0) {
      colorMark(m, colorName);
      return m;
    }
    const midMark = makeMark(colorName, '');
    midMark.appendChild(mid);
    m.parentNode.insertBefore(midMark, m.nextSibling);
    return midMark;
  }

  function wrapTextNodes(range, colorName) {
    const created = [];
    let root =
      range.commonAncestorContainer.nodeType === Node.TEXT_NODE
        ? range.commonAncestorContainer.parentNode
        : range.commonAncestorContainer;
    if (!root || !root.isConnected) root = document.body;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = [];
    let n;
    while ((n = walker.nextNode())) {
      try {
        if (range.intersectsNode(n) && n.nodeValue) nodes.push(n);
      } catch {
        /* node detached */
      }
    }

    for (const node of nodes) {
      if (node.parentNode?.closest?.('mark.' + MARK)) continue;
      const r = document.createRange();
      r.selectNodeContents(node);
      if (r.compareBoundaryPoints(Range.START_TO_START, range) < 0)
        r.setStart(range.startContainer, range.startOffset);
      if (r.compareBoundaryPoints(Range.END_TO_END, range) > 0)
        r.setEnd(range.endContainer, range.endOffset);
      if (r.collapsed) continue;
      const s = r.startOffset;
      const e = r.endOffset;
      const mid = node.splitText(s);
      mid.splitText(e - s);
      const m = makeMark(colorName, '');
      mid.parentNode.insertBefore(m, mid);
      m.appendChild(mid);
      created.push(m);
    }
    return created;
  }

  // The painted run adopts the mkid of the first same-colored mark the
  // selection overlapped — that is what keeps it connected to that marking
  // across a block boundary ("both sides selected in one act"). Mere
  // adjacency is not enough: two markings painted in separate acts meet at
  // a boundary and must stay separate.
  function paintRange(range, colorName) {
    const painted = [];
    let adoptId = null;
    for (const m of marksIntersecting(range)) {
      if (m.dataset.color === colorName) {
        if (adoptId === null) adoptId = m.dataset.mkid || null;
        continue;
      }
      const mid = carveMark(m, range, colorName);
      if (mid) painted.push(mid);
    }
    painted.push(...wrapTextNodes(range, colorName));
    if (painted.length) {
      const id = adoptId ?? String(++opId);
      for (const m of painted) m.dataset.mkid = id;
    }
    window.getSelection()?.removeAllRanges();
    refreshPanel();
  }

  // ---------- panel ----------

  function refreshPanel() {
    if (!panelHost) return;
    const list = panelHost.shadowRoot.querySelector('.list');
    const marks = [...document.querySelectorAll('mark.' + MARK)];
    list.textContent = '';
    if (!marks.length) {
      list.appendChild(el('div', 'empty', 'No highlights yet — select text to mark.'));
      return;
    }
    for (const g of groupedMarks()) {
      const item = el('div', 'item');
      const dot = el('span', 'dot');
      dot.style.backgroundColor = COLOR[g.marks[0].dataset.color] ?? '#ccc';
      const text = g.marks
        .map((m) => m.textContent)
        .join('')
        .replace(/\s+/g, ' ')
        .trim();
      const q = el('span', 'q', text);
      item.append(dot, q);
      list.appendChild(item);
    }
  }

  function openPanel() {
    if (panelHost) return;
    const { h, root } = host(CSS, {
      position: 'fixed',
      zIndex: '2147483647',
      right: '16px',
      top: '80px',
    });
    const panel = el('div', 'panel');
    const hd = el('div', 'hd');
    hd.appendChild(el('span', '', 'Highlights'));
    const close = el('button', '', '×');
    close.title = 'Close';
    close.addEventListener('click', closePanel);
    hd.appendChild(close);
    const list = el('div', 'list');
    const ft = el('div', 'ft');
    const copyAll = el('button', '', 'Copy all');
    copyAll.addEventListener('click', () => {
      copyAllQuotes();
      copyAll.textContent = 'Copied';
      setTimeout(() => (copyAll.textContent = 'Copy all'), 1200);
    });
    const clear = el('button', '', 'Clear all');
    clear.addEventListener('click', () => {
      [...document.querySelectorAll('mark.' + MARK)].forEach(unwrapMark);
      refreshPanel();
    });
    ft.append(copyAll, clear);
    panel.append(hd, list, ft);
    root.appendChild(panel);
    panelHost = h;
    panelOpen = true;
    refreshPanel();
  }

  function closePanel() {
    panelHost?.remove();
    panelHost = null;
    panelOpen = false;
  }

  function togglePanel() {
    panelOpen ? closePanel() : openPanel();
  }

  function copyAllQuotes() {
    const text = groupedMarks()
      .map(
        (g) =>
          '- ' +
          g.marks
            .map((m) => m.textContent)
            .join('')
            .replace(/\s+/g, ' ')
            .trim()
      )
      .join('\n');
    copyText(text);
  }

  function copyText(text) {
    if (!text) return;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(() => legacyCopy(text));
    } else {
      legacyCopy(text);
    }
  }

  function legacyCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.cssText = 'position:fixed;opacity:0;';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
    } catch {
      /* no-op */
    }
    ta.remove();
  }

  // ---------- listeners ----------

  function onMouseUp(e) {
    if (e.button !== 0 || e.target.dataset?.marker) return;
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    if (!range.toString().trim()) return;
    showSelectionPopup(range);
  }

  function onClick(e) {
    if (e.target.dataset?.marker) return;
    const mark = e.target.closest?.('mark.' + MARK);
    if (!mark) return;
    // A click ending a drag inside a mark must not swap the selection
    // popup for the mark popup — the user is selecting, not clicking.
    const sel = window.getSelection();
    if (sel && sel.rangeCount && !sel.isCollapsed) return;
    e.preventDefault();
    e.stopPropagation();
    showMarkPopup(mark);
  }

  function onMouseDown(e) {
    if (!popupHost || popupIsSelection || e.target.dataset?.marker) return;
    dismissPopup();
  }

  function onSelectionChange() {
    if (!popupHost || !popupIsSelection) return;
    const sel = window.getSelection();
    const insideUI = sel?.anchorNode?.getRootNode?.()?.host?.dataset?.marker;
    if (!sel || sel.isCollapsed || sel.rangeCount === 0 || insideUI) {
      dismissPopup();
      return;
    }
    popupAnchor = sel.getRangeAt(0);
    positionPopup(popupHost, popupAnchor.getBoundingClientRect());
  }

  function onKeyDown(e) {
    if (e.key === 'Escape') {
      if (popupHost) dismissPopup();
      else if (panelOpen) closePanel();
    }
  }

  function onScroll() {
    if (!popupHost || !popupAnchor) return;
    let rect;
    try {
      rect = popupAnchor.getBoundingClientRect();
    } catch {
      return;
    }
    if (!rect || (rect.width === 0 && rect.height === 0)) return;
    positionPopup(popupHost, rect);
  }

  function activate() {
    if (active) return;
    active = true;
    document.addEventListener('mouseup', onMouseUp);
    document.addEventListener('click', onClick, true);
    document.addEventListener('mousedown', onMouseDown, true);
    document.addEventListener('keydown', onKeyDown, true);
    document.addEventListener('scroll', onScroll, { capture: true, passive: true });
    document.addEventListener('selectionchange', onSelectionChange);
  }

  function deactivate() {
    if (!active) return;
    active = false;
    dismissPopup();
    closePanel();
    [...document.querySelectorAll('mark.' + MARK)].forEach(unwrapMark);
    document.removeEventListener('mouseup', onMouseUp);
    document.removeEventListener('click', onClick, true);
    document.removeEventListener('mousedown', onMouseDown, true);
    document.removeEventListener('keydown', onKeyDown, true);
    document.removeEventListener('scroll', onScroll, { capture: true, passive: true });
    document.removeEventListener('selectionchange', onSelectionChange);
  }

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg.type === 'mk-status') sendResponse({ active });
    else if (msg.type === 'mk-activate') activate();
    else if (msg.type === 'mk-deactivate') deactivate();
    else if (msg.type === 'mk-toggle-panel' && active) togglePanel();
  });

  // Injection itself is the activation gesture.
  activate();

  window.__mk = {
    paintRange,
    unwrapMark,
    marksIntersecting,
    connected,
    sameGroup,
    activate,
    deactivate,
    openPanel,
    togglePanel,
  };
}
