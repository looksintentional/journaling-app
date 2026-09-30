import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import DOMPurify from 'dompurify';
import '@gavinlees/dom-minimap';
import { Archive, ArrowLeft, Bold, CalendarDays, Check, Heading2, Heart, ImagePlus, Italic, Link2, List, ListOrdered, Moon, MoreHorizontal, Plus, Quote, RemoveFormatting, Search, Strikethrough, Sun, Trash2, Underline, X } from 'lucide-react';
import { deleteImages, imageIds, loadImage, saveImage } from './imageStore';
import Calendar from './Calendar';
import './style.css';

const KEY = 'stillroom.entries.v3';
const PREVIOUS_KEY = 'stillroom.entries.v2';
const THEME_KEY = 'stillroom.theme';
const initialTheme = (() => {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch { /* Storage may be unavailable. */ }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
})();
document.documentElement.dataset.theme = initialTheme;
document.documentElement.style.colorScheme = initialTheme;
const iso = (date = new Date()) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const daysAgo = amount => { const date = new Date(); date.setDate(date.getDate() - amount); return iso(date); };
const format = (value, options) => new Date(`${value}T12:00:00`).toLocaleDateString('en-US', options);
const escape = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const fromText = value => value ? value.split(/\n\n+/).map(paragraph => `<p>${escape(paragraph).replaceAll('\n', '<br>')}</p>`).join('') : '<p><br></p>';
const clean = html => DOMPurify.sanitize(html, { ALLOWED_TAGS: ['p', 'div', 'br', 'figure', 'img', 'figcaption', 'strong', 'b', 'em', 'i', 'u', 's', 'strike', 'span', 'ul', 'ol', 'li', 'blockquote', 'h2', 'a'], ALLOWED_ATTR: ['class', 'data-image-id', 'data-align', 'src', 'alt', 'contenteditable', 'href'] });
function normalizeHtml(html) {
  const document = new DOMParser().parseFromString(clean(html), 'text/html');
  document.querySelectorAll('p').forEach(paragraph => {
    if (!paragraph.hasChildNodes() && (paragraph.nextElementSibling?.matches('ul, ol, blockquote, h2') || paragraph.previousElementSibling?.matches('ul, ol, blockquote, h2'))) paragraph.remove();
  });
  document.querySelectorAll('img').forEach(image => {
    if (!image.closest('figure[data-image-id]')) image.remove();
    else image.removeAttribute('src');
  });
  return document.body.innerHTML;
}
const sample = [
  { id: 'rain', date: daysAgo(1), title: 'The quiet after the rain', body: 'The rain stopped sometime before breakfast. I opened the window and the whole street seemed to be holding its breath.\n\nThere was no urgency in the morning. Just coffee cooling beside me, the soft sound of tires on wet pavement, and enough room in my thoughts to notice both.\n\nI want to remember that a slow day is not an empty day.', mood: 'Calm', tags: ['morning', 'gratitude'], favorite: true, archived: false, photo: '/cafe.jpg', createdAt: 4 },
  { id: 'talk', date: daysAgo(3), title: 'A conversation worth keeping', body: 'We talked for longer than either of us planned. It felt easy to say the things I had been carrying around.\n\nSome conversations leave the room a little lighter.', mood: 'Bright', tags: ['people'], favorite: false, archived: false, createdAt: 3 },
  { id: 'train', date: daysAgo(7), title: 'Notes from the train', body: 'The city slipped past the window in fragments. I watched strangers arrive and leave, each carrying a day I know nothing about.', mood: 'Reflective', tags: ['travel'], favorite: false, archived: false, createdAt: 2 },
  { id: 'less', date: daysAgo(11), title: 'What I need less of', body: 'Less rushing. Less noise. Less trying to make every moment productive.\n\nMore time to breathe before choosing what comes next.', mood: 'Heavy', tags: ['reflection'], favorite: true, archived: false, createdAt: 1 },
];
const moods = [['Calm', '◡'], ['Bright', '✦'], ['Reflective', '◌'], ['Heavy', '−']];
function readEntries() {
  try {
    const current = JSON.parse(localStorage.getItem(KEY));
    if (Array.isArray(current)) return current.map(entry => ({ ...entry, html: normalizeHtml(entry.html || fromText(entry.body || '')) }));
    const previous = JSON.parse(localStorage.getItem(PREVIOUS_KEY));
    return (Array.isArray(previous) ? previous : sample).map(entry => ({ ...entry, html: normalizeHtml(entry.html || fromText(entry.body || '')), tags: entry.tags || [] }));
  } catch { return sample.map(entry => ({ ...entry, html: fromText(entry.body), tags: entry.tags || [] })); }
}

function CoverImage({ entry }) {
  const coverId = entry.coverId || imageIds(entry.html)[0];
  const [url, setUrl] = useState(coverId ? '' : entry.photo || '');
  useEffect(() => {
    if (!coverId) { setUrl(entry.photo || ''); return; }
    let current = true;
    let objectUrl;
    loadImage(coverId).then(blob => { if (blob && current) { objectUrl = URL.createObjectURL(blob); setUrl(objectUrl); } }).catch(() => setUrl(''));
    return () => { current = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [coverId, entry.photo]);
  return url ? <img src={url} alt="Entry cover" /> : null;
}

function WritingCanvas({ entry, onChange, onCoverChange }) {
  const editorRef = useRef(null);
  const scrollerRef = useRef(null);
  const shellRef = useRef(null);
  const fileRef = useRef(null);
  const rangeRef = useRef(null);
  const urlsRef = useRef(new Map());
  const minimapRef = useRef(null);
  const minimapEnabledRef = useRef(false);
  const refreshTimerRef = useRef(null);
  const [selectedImage, setSelectedImage] = useState(null);
  const [uploadError, setUploadError] = useState('');
  const [formatMenu, setFormatMenu] = useState(null);
  const [linkEditing, setLinkEditing] = useState(false);
  const [linkValue, setLinkValue] = useState('');
  const [linkError, setLinkError] = useState('');
  const [activeFormats, setActiveFormats] = useState([]);
  const menuRef = useRef(null);

  const measure = () => {
    const node = scrollerRef.current;
    if (!node || !minimapRef.current) return;
    node.style.setProperty('--fade-top', node.scrollTop > 2 ? '22px' : '0px');
    node.style.setProperty('--fade-bottom', node.scrollTop + node.clientHeight < node.scrollHeight - 2 ? '22px' : '0px');
    const enabled = node.scrollHeight - node.clientHeight > 80;
    if (enabled !== minimapEnabledRef.current) {
      minimapRef.current.setEnabled(enabled);
      minimapEnabledRef.current = enabled;
    }
  };
  const refreshMinimap = () => {
    clearTimeout(refreshTimerRef.current);
    refreshTimerRef.current = setTimeout(() => {
      measure();
      if (minimapEnabledRef.current) minimapRef.current?.refresh();
    }, 180);
  };
  const hydrateImages = async () => {
    const figures = [...(editorRef.current?.querySelectorAll('[data-image-id]') || [])];
    await Promise.all(figures.map(async figure => {
      const id = figure.dataset.imageId;
      figure.draggable = false;
      figure.querySelector('img').draggable = false;
      if (urlsRef.current.has(id)) { figure.querySelector('img').src = urlsRef.current.get(id); return; }
      const blob = await loadImage(id);
      if (!blob || !figure.isConnected) return;
      const url = URL.createObjectURL(blob);
      urlsRef.current.set(id, url);
      figure.querySelector('img').src = url;
    }));
    refreshMinimap();
  };
  useLayoutEffect(() => {
    rangeRef.current = null;
    setFormatMenu(null);
    editorRef.current.innerHTML = normalizeHtml(entry.html || fromText(entry.body || ''));
    minimapRef.current = window.DomMinimap.create({
      content: editorRef.current,
      scrollElement: scrollerRef.current,
      host: shellRef.current,
      enabled: false,
      width: 72,
      zIndex: 3,
      background: '#fcfcfc',
      borderColor: 'transparent',
      sliderColor: 'rgba(55, 55, 55, 0.08)',
      sliderHoverColor: 'rgba(55, 55, 55, 0.16)',
    });
    Object.assign(minimapRef.current.element.style, { position: 'absolute', top: '40px', bottom: '0', right: '0' });
    const minimap = minimapRef.current.element;
    let drag = null;
    const scale = () => (minimap.clientWidth - 1) / Math.max(editorRef.current.getBoundingClientRect().width, 1);
    const scrollTo = value => { scrollerRef.current.scrollTop = Math.max(0, Math.min(value, scrollerRef.current.scrollHeight - scrollerRef.current.clientHeight)); };
    const pointerDown = event => {
      if (event.button !== 0) return;
      event.stopImmediatePropagation();
      const preview = minimap.querySelector('.dom-minimap-content').getBoundingClientRect();
      const strip = minimap.getBoundingClientRect();
      const y = event.clientY;
      // The library maps the entire strip, including its empty portion, to the document.
      if (y < Math.max(strip.top, preview.top) || y > Math.min(strip.bottom, preview.bottom)) return;
      const slider = minimap.querySelector('.dom-minimap-slider').getBoundingClientRect();
      if (y < slider.top || y > slider.bottom) scrollTo((y - preview.top) / scale() - scrollerRef.current.clientHeight / 2);
      drag = { id: event.pointerId, y, scrollTop: scrollerRef.current.scrollTop };
      minimap.setPointerCapture(event.pointerId);
      event.preventDefault();
    };
    const pointerMove = event => {
      if (!drag || event.pointerId !== drag.id) return;
      event.stopImmediatePropagation();
      scrollTo(drag.scrollTop + (event.clientY - drag.y) / scale());
      event.preventDefault();
    };
    const pointerUp = event => {
      if (!drag || event.pointerId !== drag.id) return;
      event.stopImmediatePropagation();
      drag = null;
    };
    minimap.addEventListener('pointerdown', pointerDown, true);
    minimap.addEventListener('pointermove', pointerMove, true);
    minimap.addEventListener('pointerup', pointerUp, true);
    minimap.addEventListener('pointercancel', pointerUp, true);
    hydrateImages();
    requestAnimationFrame(measure);
    const observer = new ResizeObserver(() => { measure(); refreshMinimap(); });
    observer.observe(scrollerRef.current);
    return () => { observer.disconnect(); clearTimeout(refreshTimerRef.current); minimap.removeEventListener('pointerdown', pointerDown, true); minimap.removeEventListener('pointermove', pointerMove, true); minimap.removeEventListener('pointerup', pointerUp, true); minimap.removeEventListener('pointercancel', pointerUp, true); minimapRef.current?.destroy(); minimapRef.current = null; urlsRef.current.forEach(url => URL.revokeObjectURL(url)); urlsRef.current.clear(); };
  }, [entry.id]);
  const save = () => {
    editorRef.current.querySelectorAll('img').forEach(image => { if (!image.closest('figure[data-image-id]')) image.remove(); });
    const seenImages = new Set();
    editorRef.current.querySelectorAll('figure[data-image-id]').forEach(figure => {
      if (seenImages.has(figure.dataset.imageId)) figure.remove();
      else seenImages.add(figure.dataset.imageId);
    });
    const copy = editorRef.current.cloneNode(true);
    const html = normalizeHtml(copy.innerHTML);
    const body = editorRef.current.innerText || '';
    onChange({ html, body });
    refreshMinimap();
  };
  const rememberCaret = () => {
    const selection = window.getSelection();
    if (selection?.rangeCount && editorRef.current?.contains(selection.anchorNode)) {
      rangeRef.current = selection.getRangeAt(0).cloneRange();
      const commands = ['bold', 'italic', 'underline', 'strikeThrough', 'insertUnorderedList', 'insertOrderedList'];
      const next = commands.filter(command => document.queryCommandState(command));
      setActiveFormats(current => current.join('|') === next.join('|') ? current : next);
    }
  };
  const restoreCaret = () => {
    const editor = editorRef.current;
    editor.focus();
    const range = rangeRef.current;
    if (!range || !editor.contains(range.startContainer)) return;
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
  };
  const format = (command, value) => {
    restoreCaret();
    document.execCommand('styleWithCSS', false, 'false');
    document.execCommand(command, false, value);
    if (['insertUnorderedList', 'insertOrderedList', 'formatBlock'].includes(command)) {
      editorRef.current.querySelectorAll('p, div').forEach(block => {
        const child = [...block.children].find(node => node.matches('ul, ol, blockquote, h2'));
        if (child && [...block.childNodes].every(node => node === child || node.nodeName === 'BR' || (node.nodeType === Node.TEXT_NODE && !node.textContent.trim()))) block.replaceWith(child);
      });
    }
    rememberCaret();
    save();
    setFormatMenu(null);
  };
  const openFormatMenu = (clientX, clientY) => {
    const shell = shellRef.current.getBoundingClientRect();
    setFormatMenu({
      x: Math.max(8, Math.min(clientX - shell.left, shell.width - 276)),
      y: Math.max(8, Math.min(clientY - shell.top, shell.height - 350)),
    });
    setLinkEditing(false);
    setLinkError('');
  };
  const openLink = event => {
    rememberCaret();
    const rect = event.currentTarget.getBoundingClientRect();
    openFormatMenu(rect.left, rect.bottom + 6);
    setLinkValue('');
    setLinkEditing(true);
  };
  const addLink = event => {
    event.preventDefault();
    const value = linkValue.trim();
    let href;
    try {
      href = new URL(/^[a-z][a-z\d+.-]*:/i.test(value) ? value : /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value) ? `mailto:${value}` : `https://${value}`);
      if (!['http:', 'https:', 'mailto:'].includes(href.protocol)) throw new Error('Unsupported link');
    } catch { setLinkError('Enter a valid web or email address.'); return; }
    restoreCaret();
    const selection = window.getSelection();
    if (selection?.isCollapsed) {
      const safe = escape(href.href).replaceAll('"', '&quot;');
      document.execCommand('insertHTML', false, `<a href="${safe}">${safe}</a>&nbsp;`);
    } else document.execCommand('createLink', false, href.href);
    rememberCaret();
    save();
    setFormatMenu(null);
    setLinkEditing(false);
  };
  useEffect(() => {
    const closeOutside = event => { if (!menuRef.current?.contains(event.target)) setFormatMenu(null); };
    const closeEscape = event => { if (event.key === 'Escape') setFormatMenu(null); };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', closeEscape);
    return () => { document.removeEventListener('pointerdown', closeOutside); document.removeEventListener('keydown', closeEscape); };
  }, []);
  useEffect(() => {
    if (formatMenu && !linkEditing) menuRef.current?.querySelector('button')?.focus();
  }, [formatMenu, linkEditing]);
  const insertImage = async event => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const insertionRange = rangeRef.current?.cloneRange();
    if (!file.type.startsWith('image/')) { setUploadError('Choose an image file.'); return; }
    if (file.size > 12 * 1024 * 1024) { setUploadError('Choose an image smaller than 12 MB.'); return; }
    setUploadError('');
    let id;
    try { id = await saveImage(file); }
    catch { setUploadError('The image could not be saved on this device.'); return; }
    const url = URL.createObjectURL(file);
    urlsRef.current.set(id, url);
    const figure = document.createElement('figure');
    figure.className = 'polaroid';
    figure.dataset.imageId = id;
    figure.dataset.align = imageIds(entry.html).length % 2 ? 'right' : 'left';
    figure.contentEditable = 'false';
    figure.draggable = false;
    const image = document.createElement('img');
    image.src = url;
    image.alt = file.name;
    image.draggable = false;
    const caption = document.createElement('figcaption');
    caption.textContent = file.name.replace(/\.[^.]+$/, '').replaceAll(/[-_]/g, ' ') || 'A moment to remember';
    figure.append(image, caption);
    const editor = editorRef.current;
    const range = insertionRange && editor.contains(insertionRange.startContainer) ? insertionRange : null;
    let block = range?.startContainer?.nodeType === Node.ELEMENT_NODE ? range.startContainer : range?.startContainer?.parentElement;
    while (block && block.parentElement !== editor) block = block.parentElement;
    let paragraph;
    if (block && block.parentElement === editor && block.matches('p, div, h2, blockquote, ul, ol')) {
      const tail = range.cloneRange();
      tail.collapse(true);
      tail.setEnd(block, block.childNodes.length);
      const remainder = tail.extractContents();
      paragraph = document.createElement(remainder.hasChildNodes() ? block.tagName.toLowerCase() : 'p');
      paragraph.append(remainder);
      if (!paragraph.hasChildNodes()) paragraph.append(document.createElement('br'));
      block.after(figure, paragraph);
    } else {
      paragraph = document.createElement('p');
      paragraph.append(document.createElement('br'));
      if (range) {
        range.collapse(true);
        range.insertNode(figure);
        figure.after(paragraph);
      } else editor.append(figure, paragraph);
    }
    const next = document.createRange();
    next.selectNodeContents(paragraph);
    next.collapse(true);
    const selection = window.getSelection();
    selection.removeAllRanges(); selection.addRange(next);
    rangeRef.current = next.cloneRange();
    editor.focus();
    if (!entry.coverId && !imageIds(entry.html).length) onCoverChange(id);
    save();
  };
  const selectedFigure = () => selectedImage && editorRef.current?.querySelector(`[data-image-id="${selectedImage}"]`);
  const alignImage = side => { const figure = selectedFigure(); if (!figure) return; figure.dataset.align = side; save(); };
  const removeImage = async () => { const figure = selectedFigure(); if (!figure) return; figure.remove(); await deleteImages([selectedImage]); const url = urlsRef.current.get(selectedImage); if (url) URL.revokeObjectURL(url); urlsRef.current.delete(selectedImage); if (entry.coverId === selectedImage) onCoverChange(null); setSelectedImage(null); save(); };
  const formatActions = [
    { label: 'Bold', command: 'bold', icon: Bold, shortcut: 'Ctrl+B' },
    { label: 'Italic', command: 'italic', icon: Italic, shortcut: 'Ctrl+I' },
    { label: 'Underline', command: 'underline', icon: Underline, shortcut: 'Ctrl+U' },
    { label: 'Strikethrough', command: 'strikeThrough', icon: Strikethrough },
    { label: 'Bulleted list', command: 'insertUnorderedList', icon: List },
    { label: 'Numbered list', command: 'insertOrderedList', icon: ListOrdered },
    { label: 'Heading', command: 'formatBlock', value: 'h2', icon: Heading2 },
    { label: 'Quote', command: 'formatBlock', value: 'blockquote', icon: Quote },
    { label: 'Clear formatting', command: 'removeFormat', icon: RemoveFormatting },
  ];
  return <div className="writing-shell" ref={shellRef}>
    <div className="writing-toolbar">
      <button className="add-image" onPointerDown={rememberCaret} onClick={() => fileRef.current.click()}><ImagePlus size={17} /> Add image</button>
      <div className="format-tools" role="toolbar" aria-label="Text formatting">
        {formatActions.map(({ label, command, value, icon: Icon, shortcut }) => <button key={label} type="button" className={activeFormats.includes(command) ? 'active' : ''} aria-label={label} aria-pressed={activeFormats.includes(command)} title={shortcut ? `${label} (${shortcut})` : label} onPointerDown={event => { event.preventDefault(); rememberCaret(); }} onClick={() => format(command, value)}><Icon size={16} /></button>)}
        <button type="button" aria-label="Insert link" title="Insert link" onPointerDown={event => { event.preventDefault(); rememberCaret(); }} onClick={openLink}><Link2 size={16} /></button>
      </div>
      <input ref={fileRef} type="file" accept="image/*" onChange={insertImage} hidden />
    </div>
    {uploadError && <div className="upload-error" role="alert">{uploadError}<button onClick={() => setUploadError('')} aria-label="Dismiss error"><X size={13} /></button></div>}
    {selectedImage && <div className="image-tools"><span>Photo</span><button onClick={() => alignImage('left')}>Float left</button><button onClick={() => alignImage('right')}>Float right</button><button onClick={() => onCoverChange(selectedImage)}>Use as cover</button><button onClick={removeImage}>Remove</button><button aria-label="Close image tools" onClick={() => setSelectedImage(null)}><X size={14} /></button></div>}
    <div className="writing-scroller scroll-fade-y" ref={scrollerRef} onScroll={measure}>
      <div className="writing" ref={editorRef} contentEditable suppressContentEditableWarning role="textbox" aria-label="Journal entry" aria-multiline="true" data-placeholder="The page is yours. Start anywhere..." onInput={() => { rememberCaret(); save(); }} onBeforeInput={event => { if (event.nativeEvent.inputType === 'insertFromDrop') event.preventDefault(); }} onDragStart={event => { if (event.target.closest('figure[data-image-id]')) event.preventDefault(); }} onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); if (event.dataTransfer.files.length) setUploadError('Use Add image to place a photo.'); }} onPaste={event => { event.preventDefault(); document.execCommand('insertText', false, event.clipboardData.getData('text/plain')); }} onKeyUp={rememberCaret} onMouseUp={rememberCaret} onContextMenu={event => { event.preventDefault(); rememberCaret(); const figure = event.target.closest('figure[data-image-id]'); if (figure) { setFormatMenu(null); setSelectedImage(figure.dataset.imageId); return; } openFormatMenu(event.clientX || event.target.getBoundingClientRect().left, event.clientY || event.target.getBoundingClientRect().top); }} onClick={event => { rememberCaret(); const figure = event.target.closest('figure[data-image-id]'); if (figure) setSelectedImage(figure.dataset.imageId); else setSelectedImage(null); }} />
    </div>
    {formatMenu && <div className="format-menu" ref={menuRef} style={{ left: formatMenu.x, top: formatMenu.y }} role="menu" aria-label="Text formatting" onKeyDown={event => { if (!['ArrowDown', 'ArrowUp'].includes(event.key)) return; event.preventDefault(); const buttons = [...event.currentTarget.querySelectorAll('button')]; const index = buttons.indexOf(document.activeElement); buttons[(index + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length]?.focus(); }}>
      {linkEditing ? <form className="format-link-form" onSubmit={addLink}><label htmlFor="journal-link">Link address</label><input id="journal-link" autoFocus value={linkValue} onChange={event => { setLinkValue(event.target.value); setLinkError(''); }} placeholder="https://example.com" /><div className="format-link-actions"><button type="button" onClick={() => setLinkEditing(false)}>Back</button><button type="submit">Add link</button></div>{linkError && <small role="alert">{linkError}</small>}</form> : <>
        <div className="format-menu-heading">Format text</div>
        {formatActions.map(({ label, command, value, icon: Icon, shortcut }) => <button type="button" role="menuitem" key={label} className={activeFormats.includes(command) ? 'active' : ''} onPointerDown={event => event.preventDefault()} onClick={() => format(command, value)}><Icon size={16} /><span>{label}</span>{shortcut && <kbd>{shortcut}</kbd>}</button>)}
        <button type="button" role="menuitem" onPointerDown={event => event.preventDefault()} onClick={() => { setLinkValue(''); setLinkEditing(true); }}><Link2 size={16} /><span>Insert link</span></button>
      </>}
    </div>}
  </div>;
}

function App() {
  const [theme, setTheme] = useState(initialTheme);
  const transitionRef = useRef(null);
  const [entries, setEntries] = useState(readEntries);
  const [activeId, setActiveId] = useState(null);
  const [filter, setFilter] = useState('All');
  const [query, setQuery] = useState('');
  const [chosenDate, setChosenDate] = useState(iso());
  const [mobile, setMobile] = useState(false);
  const [settings, setSettings] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [tagging, setTagging] = useState(false);
  const [tag, setTag] = useState('');
  const toggleTheme = event => {
    const next = theme === 'dark' ? 'light' : 'dark';
    const apply = () => {
      flushSync(() => setTheme(next));
      document.documentElement.dataset.theme = next;
      document.documentElement.style.colorScheme = next;
      try { localStorage.setItem(THEME_KEY, next); } catch { /* Theme still works for this visit. */ }
    };
    if (!document.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { apply(); return; }
    transitionRef.current?.skipTransition();
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = bounds.left + bounds.width / 2;
    const y = bounds.top + bounds.height / 2;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const transition = document.startViewTransition(apply);
    transitionRef.current = transition;
    transition.ready.then(() => {
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: 560, easing: 'cubic-bezier(.22, 1, .36, 1)', pseudoElement: '::view-transition-new(root)' }
      );
    }).catch(() => {}).finally(() => { if (transitionRef.current === transition) transitionRef.current = null; });
  };
  const themeButton = <button className="theme-toggle" onClick={toggleTheme} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`} title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`} aria-pressed={theme === 'dark'}>{theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}</button>;
  useEffect(() => localStorage.setItem(KEY, JSON.stringify(entries)), [entries]);
  const sorted = useMemo(() => [...entries].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt), [entries]);
  const active = entries.find(entry => entry.id === activeId) || sorted.find(entry => !entry.archived) || sorted[0];
  const visible = sorted.filter(entry => (filter === 'Archive' ? entry.archived : !entry.archived) && (filter !== 'Favorites' || entry.favorite) && `${entry.title} ${entry.body} ${entry.mood} ${(entry.tags || []).join(' ')}`.toLowerCase().includes(query.trim().toLowerCase()));
  const update = patch => setEntries(list => list.map(entry => entry.id === active.id ? { ...entry, ...patch } : entry));
  const create = () => { const id = crypto.randomUUID(); setEntries(list => [{ id, date: chosenDate, title: '', body: '', html: '<p><br></p>', mood: 'Calm', tags: [], favorite: false, archived: false, createdAt: Date.now() }, ...list]); setActiveId(id); setMobile(true); setFilter('All'); };
  const choose = entry => { setActiveId(entry.id); setMobile(true); setTagging(false); };
  const addTag = () => { const value = tag.trim().replace(/^#/, ''); if (value && active && !active.tags.includes(value)) update({ tags: [...active.tags, value] }); setTagging(false); setTag(''); };
  const wordCount = active?.body.trim() ? active.body.trim().split(/\s+/).length : 0;
  const remove = async () => { const ids = imageIds(active.html); setEntries(list => list.filter(entry => entry.id !== active.id)); setActiveId(null); setMobile(false); setDeleting(false); await deleteImages(ids); };
  const exportJournal = () => { const text = sorted.map(entry => `${format(entry.date, { month: 'long', day: 'numeric', year: 'numeric' })} — ${entry.title || 'Untitled'}\nMood: ${entry.mood}\nTags: ${(entry.tags || []).join(', ')}\n\n${entry.body}`).join('\n\n────────\n\n'); const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' })); const link = document.createElement('a'); link.href = url; link.download = 'still-journal.txt'; link.click(); URL.revokeObjectURL(url); setSettings(false); };
  return <div className="app"><aside className={`rail ${mobile ? 'rail-hidden' : ''}`}><div className="rail-top"><div className="brand"><b>S</b><span>STILL.JOURNAL</span></div><div className="rail-controls">{themeButton}<button className="plain" onClick={() => setSettings(true)} aria-label="Journal settings"><MoreHorizontal size={20} /></button></div></div><h1>Good {new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 17 ? 'afternoon' : 'evening'}.</h1><p className="date-label">{format(iso(), { weekday: 'long', month: 'long', day: 'numeric' }).toUpperCase()}</p><Calendar chosenDate={chosenDate} onChoose={setChosenDate} entries={entries} /><label className="search"><Search size={18} /><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search entries" aria-label="Search entries" />{query && <button onClick={() => setQuery('')} aria-label="Clear search"><X size={15} /></button>}</label><div className="filters">{['All', 'Favorites', 'Archive'].map(value => <button className={filter === value ? 'active' : ''} key={value} onClick={() => setFilter(value)}>{value === 'Favorites' && <Heart size={16} />}{value === 'Archive' && <Archive size={16} />}{value}</button>)}</div><div className="rail-scroll"><div className="section-title"><h2>{chosenDate === iso() ? 'Today' : format(chosenDate, { month: 'long', day: 'numeric' })}</h2></div><div className="today-cards">{visible.slice(0, 1).map(entry => <button className="feature-entry" key={entry.id} onClick={() => choose(entry)}><CoverImage entry={entry} /><span><b>{entry.title || 'Untitled entry'}</b><small>{format(entry.date, { month: 'short', day: 'numeric', year: 'numeric' })}</small></span></button>)}<button className="new-card" onClick={create} aria-label="Create a new entry"><Plus size={21} /></button></div><div className="section-title recent"><h2>{filter === 'Archive' ? 'Archived entries' : 'Recent entries'}</h2><small>{visible.length}</small></div><div className="entry-list" key={filter}>{visible.length ? visible.map(entry => <button key={entry.id} className={`entry-item ${active?.id === entry.id ? 'active' : ''}`} onClick={() => choose(entry)}><i /><span><b>{entry.title || 'Untitled entry'}</b><small>{format(entry.date, { month: 'short', day: 'numeric', year: 'numeric' })} · {entry.mood}</small></span><Heart size={15} fill={entry.favorite ? 'currentColor' : 'none'} /></button>) : <p className="no-results">{query ? 'No entries match your search.' : 'No entries here yet.'}</p>}</div></div><button className="floating-add" onClick={create} aria-label="New entry"><Plus size={24} /></button></aside><main className={`editor ${mobile ? 'mobile-open' : ''}`}><header className="editor-top"><button className="mobile-back" onClick={() => setMobile(false)}><ArrowLeft size={19} /> Entries</button><div className="save-label"><span>{active ? format(active.date, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }) : 'Your journal'}</span><small><Check size={12} /> Saved on this device</small></div><div className="actions"><span className="editor-theme-toggle">{themeButton}</span>{active && <><button className={active.favorite ? 'is-favorite' : ''} onClick={() => update({ favorite: !active.favorite })} aria-label="Favorite entry" aria-pressed={active.favorite}><Heart size={18} fill={active.favorite ? 'currentColor' : 'none'} /></button><button onClick={() => update({ archived: !active.archived })} aria-label={active.archived ? 'Restore entry' : 'Archive entry'}><Archive size={18} /></button><button onClick={() => setDeleting(true)} aria-label="Delete entry"><Trash2 size={18} /></button></>}</div></header>{active ? <div className="sheet" key={active.id}><div className="sheet-head"><div className="meta"><CalendarDays size={15} /><input type="date" value={active.date} onChange={event => update({ date: event.target.value })} aria-label="Entry date" /><span>·</span>{wordCount} words<span>·</span>{Math.max(1, Math.ceil(wordCount / 200))} min read</div><input className="title" value={active.title} onChange={event => update({ title: event.target.value })} placeholder="Untitled entry" aria-label="Entry title" /><div className="moods"><span>Today feels</span>{moods.map(([name, symbol]) => <button className={active.mood === name ? 'active' : ''} key={name} aria-pressed={active.mood === name} onClick={() => update({ mood: name })}><b>{symbol}</b>{name}</button>)}</div></div><WritingCanvas entry={active} onChange={update} onCoverChange={coverId => update({ coverId })} /><div className="tags"><span>Tags</span>{(active.tags || []).map(value => <button key={value} onClick={() => update({ tags: active.tags.filter(item => item !== value) })} title="Remove tag">#{value}<X size={11} /></button>)}{tagging ? <input autoFocus value={tag} onChange={event => setTag(event.target.value)} onBlur={addTag} onKeyDown={event => { if (event.key === 'Enter') addTag(); if (event.key === 'Escape') setTagging(false); }} placeholder="Tag name" aria-label="New tag" /> : <button className="add-tag" onClick={() => setTagging(true)}><Plus size={16} /> Add tag</button>}</div></div> : <div className="empty"><h2>A place for every day.</h2><p>Begin with a thought, a memory, or whatever is on your mind.</p><button onClick={create}><Plus size={17} /> New entry</button></div>}</main>{settings && <div className="overlay" onClick={() => setSettings(false)}><div className="dialog" onClick={event => event.stopPropagation()}><button className="close" onClick={() => setSettings(false)}><X size={20} /></button><h2>Your journal</h2><p>Entries and images are saved on this device. Text export includes your writing, moods, and tags.</p><button className="solid" onClick={exportJournal}>Export journal as text</button></div></div>}{deleting && <div className="overlay" onClick={() => setDeleting(false)}><div className="dialog" role="alertdialog" aria-modal="true" onClick={event => event.stopPropagation()}><h2>Delete this entry?</h2><p>This entry and its photos will be permanently removed from this device.</p><div className="dialog-actions"><button onClick={() => setDeleting(false)}>Cancel</button><button className="danger" onClick={remove}>Delete entry</button></div></div></div>}</div>;
}
createRoot(document.getElementById('root')).render(<App />);



