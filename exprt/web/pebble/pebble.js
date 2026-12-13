const DEBOUNCE_MS = 300;
let debounce_timer = null;

function esc(s) {
    return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

let baseRows = null; //May need to be patched in other places for loading and such
let prevLines = sink.value.split('\n');
function patchRaw() {
    if(lines.children.length>0) {
        if(baseRows === null) {
            baseRows = Array.from(lines.children);
        }
        const next = sink.value.split('\n');
        let p = 0;
        while(p < prevLines.length && p < next.length && prevLines[p] === next[p]) p++;
        let s = 0;
        while(s < prevLines.length - p && s < next.length - p &&
            prevLines[prevLines.length-1-s] === next[next.length-1-s]) s++;
        const rows = lines.children;
        for(let i = p; i < prevLines.length - s; i++) rows[p].remove();
        const ref = rows[p] || null;
        for(let i = p; i < next.length - s; i++) {
            const d = document.createElement('div');
            d.className = 'line';
            d.innerHTML = "<span class='raw'>" + esc(next[i]) + "</span>";
            lines.insertBefore(d, ref);
        }
        prevLines = next;
    } else {
        lines.innerHTML = sink.value.split('\n').map(l => '<div class=\'line\'><span class=\'raw\'>' + esc(l) + '</span></div>').join('');
    }
}

function paintRaw() {
    lines.innerHTML = sink.value.split('\n').map(l => '<div class=\'line\'><span class=\'raw\'>' + esc(l) + '</span></div>').join('');
}

const gutBox = gutter.parentElement;
let gutCount = 0;

function updateGutter() {
    const v = sink.value;
    let n = 1;
    for(let i = v.indexOf('\n'); i >= 0; i = v.indexOf('\n', i + 1)) n++;
    if(n === gutCount) return;                 // only rebuild when the line count changes
    gutCount = n;
    gutter.textContent = Array.from({length: n}, (_, i) => i + 1).join('\n');
    gutBox.style.width = (Math.max(3, String(n).length) + 2) + 'ch';
}
updateGutter();

const content = lines.parentElement;
function renderNow() {
    clearTimeout(debounce_timer);
    renderFn.call(sink);
    let max = 0;
    for(const l of sink.value.split('\n')) if(l.length > max) max = l.length;
    content.style.minWidth = 'calc(' + (max + 4) + 'ch)';
    updateGutter();
}

sink.addEventListener('input', () => {
    patchRaw();
    clearTimeout(debounce_timer);
    debounce_timer = setTimeout(renderNow, DEBOUNCE_MS);
    broadcast('RUN sink.value = `'+sink.value+'`; renderNow()');  //<- Add escaping and debouncing for this later
});

function drawSelection() {
    selEl.innerHTML = '';
    const s = sink.selectionStart, e = sink.selectionEnd;
    if(s === e) return;
    const vlines = sink.value.split('\n');
    let o = 0;
    for(let i = 0; i < vlines.length; i++) {
        const len = vlines[i].length;
        if(o > e) break;
        if(e > o && s <= o + len) {
            const a = Math.max(s, o) - o;
            let b = Math.min(e, o + len) - o;
            if(e > o + len) b += 1;
            if(b > a) {
                const r = document.createElement('div');
                r.style.cssText = 'position:absolute;background-color:rgba(235,175,47,0.28);'
                    + 'left:' + a + 'ch;width:' + (b - a) + 'ch;'
                    + 'top:calc(' + i + ' * ' + LH + ');height:' + LH;
                selEl.appendChild(r);
            }
        }
        o += len + 1;
    }
}

function drawCaret() {
    const pos = sink.selectionDirection === 'backward' ? sink.selectionStart : sink.selectionEnd;
    const before = sink.value.slice(0, pos);
    const y = before.split('\n').length - 1;
    const x = before.length - (before.lastIndexOf('\n') + 1);
    caret.style.setProperty('--x', x);
    caret.style.setProperty('--y', y);
    caret.style.animation = 'none'; caret.offsetWidth; caret.style.animation = '';
    drawSelection();
}

['input','keyup','keydown','click','focus','select','selectionchange']
    .forEach(e => sink.addEventListener(e, drawCaret));
document.addEventListener('selectionchange', () => {
    if(document.activeElement === sink) drawCaret();
});



const HOVER_MS = 400;
let hoverTimer = null;
let hoverPtr = null;

function tokAt(cx, cy) {
    return document.elementsFromPoint(cx, cy)
        .find(e => e.classList.contains('tok') && e.dataset.ptr);
}
function placeAnchor(t) {
    const r = t.getBoundingClientRect();
    const c = codeEl.getBoundingClientRect();
    anchor.style.visibility = 'hidden';
    anchor.style.left = (r.left - c.left + codeEl.scrollLeft) + 'px';
    anchor.style.top  = (r.bottom - c.top + codeEl.scrollTop + 4) + 'px';
}
function hideAnchor() { anchor.style.visibility = 'hidden'; }
function sendHover(ptr, tok) {
    placeAnchor(tok);
    new Function(fill_capture(hoverFragment, JSON.stringify(ptr))).call(sink);
}

new MutationObserver(() => {
    const p = anchor.firstElementChild;
    const has = p && p.childNodes.length && hoverPtr;
    anchor.style.visibility = has ? 'visible' : 'hidden';
}).observe(anchor, {childList: true, subtree: true});

const ERR_HIDE_MS = 25;
let errTimer = null;
let errPath = null; 
let overErr = false; 

function errAt(cx, cy) {
    return document.elementsFromPoint(cx, cy)
        .find(e => e.classList.contains('err') && e.dataset.errorpath);
}
function placeErr(box) {
    const r = box.getBoundingClientRect();
    const c = codeEl.getBoundingClientRect();
    errAnchor.style.visibility = 'hidden';
    errAnchor.style.left = (r.left - c.left + codeEl.scrollLeft) + 'px';
    errAnchor.style.top  = (r.bottom - c.top + codeEl.scrollTop) + 'px';
}
function hideErrNow() { clearTimeout(errTimer); errPath = null; errAnchor.style.visibility = 'hidden'; }
function scheduleHideErr() {
    clearTimeout(errTimer);
    errTimer = setTimeout(() => { if(!overErr) hideErrNow(); }, ERR_HIDE_MS);
}
function sendErr(box) {
    const path = box.dataset.errorpath;
    if(path === errPath) return;
    errPath = path;
    placeErr(box);
    new Function(fill_capture(errFragment, JSON.stringify(path))).call(sink);
}

new MutationObserver(() => {
    const p = errAnchor.firstElementChild;
    const has = p && p.childNodes.length && errPath;
    errAnchor.style.visibility = has ? 'visible' : 'hidden';
}).observe(errAnchor, {childList: true, subtree: true});
errAnchor.addEventListener('mouseenter', () => { overErr = true; clearTimeout(errTimer); });
errAnchor.addEventListener('mouseleave', () => { overErr = false; scheduleHideErr(); });

sink.addEventListener('mousemove', ev => {
    const box = errAt(ev.clientX, ev.clientY);
    if(box) {
        clearTimeout(hoverTimer); hoverPtr = null; hideAnchor();
        clearTimeout(errTimer);
        sendErr(box);
        return;
    }
    if(errPath) scheduleHideErr();

    const t = tokAt(ev.clientX, ev.clientY);
    const ptr = t ? t.dataset.ptr : null;
    if(ptr === hoverPtr) return;
    clearTimeout(hoverTimer);
    hoverPtr = ptr;
    hideAnchor();
    if(!ptr) return;
    hoverTimer = setTimeout(() => sendHover(ptr, t), HOVER_MS);
});
sink.addEventListener('mouseleave', () => { clearTimeout(hoverTimer); hoverPtr = null; hideAnchor(); });
sink.addEventListener('input', () => { clearTimeout(hoverTimer); hoverPtr = null; hideAnchor(); });
codeEl.addEventListener('scroll', hideAnchor);

sink.dispatchEvent(new Event('input'));
sink.focus();

let ctxOpen = false;
let ctxPtr = null;

function hideCtx() {
    ctxOpen = false;
    ctxPtr = null;
    ctxAnchor.style.visibility = 'hidden';
}

function placeCtx(ev) {
    const c = codeEl.getBoundingClientRect();
    ctxAnchor.style.visibility = 'hidden';
    ctxAnchor.style.left = (ev.clientX - c.left + codeEl.scrollLeft) + 'px';
    ctxAnchor.style.top  = (ev.clientY - c.top  + codeEl.scrollTop) + 'px';
}

new MutationObserver(() => {
    const p = ctxAnchor.firstElementChild;
    const has = p && p.childNodes.length && ctxOpen;
    ctxAnchor.style.visibility = has ? 'visible' : 'hidden';
    if(!has) return;
    const r = ctxAnchor.getBoundingClientRect();
    const c = codeEl.getBoundingClientRect();
    if(r.right > c.right)   ctxAnchor.style.left = (parseFloat(ctxAnchor.style.left) - (r.right - c.right)) + 'px';
    if(r.bottom > c.bottom) ctxAnchor.style.top  = (parseFloat(ctxAnchor.style.top)  - r.height) + 'px';
}).observe(ctxAnchor, {childList: true, subtree: true});

sink.addEventListener('contextmenu', ev => {
    const t = tokAt(ev.clientX, ev.clientY);
    if(!t) { hideCtx(); return; }          
    ev.preventDefault();
    clearTimeout(hoverTimer); hoverPtr = null; hideAnchor();  
    placeCtx(ev);
    ctxOpen = true;
    ctxPtr = t.dataset.ptr;
    new Function(fill_capture(contextFragment, JSON.stringify(ctxPtr))).call(sink);
});

document.addEventListener('mousedown', ev => {
    if(ctxOpen && !ctxAnchor.contains(ev.target)) hideCtx();
});
document.addEventListener('keydown', ev => { if(ev.key === 'Escape') hideCtx(); });
sink.addEventListener('input', hideCtx);
codeEl.addEventListener('scroll', hideCtx);
window.addEventListener('blur', hideCtx);

gutBox.addEventListener('wheel', ev => {
    ev.preventDefault();
    sink.scrollTop += ev.deltaY;
}, {passive: false});
sink.addEventListener('scroll', () => {
    layer.style.transform = 'translate(' + (-sink.scrollLeft) + 'px,' + (-sink.scrollTop) + 'px)';
    gutter.style.transform = 'translateY(' + (-sink.scrollTop) + 'px)';
    hideAnchor();
    hideCtx();
});
const INDENT = '    ';
const CLOSE = {'(':')', '[':']', '{':'}', '"':'"'};
const ins = t => document.execCommand('insertText', false, t);
const lineStart = (v, p) => v.lastIndexOf('\n', p - 1) + 1;
const lineEnd = (v, p) => { const i = v.indexOf('\n', p); return i < 0 ? v.length : i; };

sink.addEventListener('keydown', ev => {
    if(ev.isComposing || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const v = sink.value, s = sink.selectionStart, e = sink.selectionEnd;
    const ls = lineStart(v, s);

    if(ev.key === 'Enter' && !ev.shiftKey) {
        ev.preventDefault();
        const ind = /^ */.exec(v.slice(ls))[0].slice(0, s - ls);
        if(v[s-1] === '{' && v[e] === '}') {
            ins('\n' + ind + INDENT + '\n' + ind);
            sink.setSelectionRange(s + 1 + ind.length + INDENT.length, s + 1 + ind.length + INDENT.length);
        } else if(v[s-1] === '{') ins('\n' + ind + INDENT);
        else ins('\n' + ind);
        return;
    }

    if(ev.key === 'Tab') {
        ev.preventDefault();
        const multi = v.slice(s, e).includes('\n');
    
        // plain Tab on a caret or single-line selection: jump to the next 4-column stop
        if(!ev.shiftKey && !multi) { ins(INDENT.slice(0, 4 - ((s - ls) % 4))); return; }
    
        // block indent/outdent. A selection ending at column 0 doesn't include that last line
        const eEff = (e > s && v[e-1] === '\n') ? e - 1 : e;
        const a = lineStart(v, s), b = lineEnd(v, eEff);
        const rows = v.slice(a, b).split('\n');
        const removed = [];
        const out = rows.map(l => {
            if(!ev.shiftKey) return l ? INDENT + l : l;
            const n = (/^ {1,4}/.exec(l) || [''])[0].length;
            removed.push(n);
            return l.slice(n);
        }).join('\n');
        if(out === v.slice(a, b)) return;                  // nothing to outdent
    
        sink.setSelectionRange(a, b);
        ins(out);
    
        // keep the selection on the same text instead of selecting the whole block
        const firstDelta = ev.shiftKey ? -removed[0] : (rows[0] ? INDENT.length : 0);
        const ns = Math.max(a, s + firstDelta);
        const ne = (s === e) ? ns : Math.max(ns, e + (out.length - (b - a)));
        sink.setSelectionRange(ns, ne);
        return;
    }

    if(ev.key === 'Backspace' && s === e && s > 0) {
        if(CLOSE[v[s-1]] === v[s]) {                         // delete an empty pair
            ev.preventDefault(); sink.setSelectionRange(s-1, s+1); document.execCommand('delete'); return;
        }
        const lead = v.slice(ls, s);
        if(lead.length && /^ +$/.test(lead)) {               // delete back to the previous indent stop
            ev.preventDefault();
            sink.setSelectionRange(s - (((lead.length - 1) % 4) + 1), s);
            document.execCommand('delete');
        }
        return;
    }

    if(CLOSE[ev.key] || Object.values(CLOSE).includes(ev.key)) {
        const c = CLOSE[ev.key];
        if(s !== e && c) {                                   // wrap selection
            ev.preventDefault(); ins(ev.key + v.slice(s, e) + c); sink.setSelectionRange(s+1, e+1); return;
        }
        if(s === e && v[s] === ev.key && (!c || c === ev.key || true)) {   // type over a closer
            if(Object.values(CLOSE).includes(ev.key)) { ev.preventDefault(); sink.setSelectionRange(s+1, s+1); return; }
        }
        if(c && s === e && /^[\s)\]}]?$/.test(v[s] || '') && !(ev.key === '"' && /\w/.test(v[s-1] || ''))) {
            ev.preventDefault(); ins(ev.key + c); sink.setSelectionRange(s+1, s+1);
        }
    }
});



document.addEventListener('keydown', ev => {
    if(!ev.altKey || ev.code !== 'KeyI') return;   // ev.code, since Alt+I is a dead key on Mac
    ev.preventDefault();

    clearTimeout(debounce_timer);                  // cancel any pending recompile
    const rows = sink.value.split('\n');
    const at = Math.floor(Math.random() * (rows.length + 1));
    const n = 1 + Math.floor(Math.random() * 4);
    const fresh = Array.from({length: n}, (_, i) => '// inserted ' + (i + 1) + ' at line ' + (at + 1));

    // keep the caret on the same text if the insert lands above it
    const s = sink.selectionStart, e = sink.selectionEnd;
    let off = 0;
    for(let i = 0; i < at; i++) off += rows[i].length + 1;
    const grown = fresh.join('\n').length + 1;

    rows.splice(at, 0, ...fresh);
    sink.value = rows.join('\n');
    sink.setSelectionRange(s >= off ? s + grown : s, e >= off ? e + grown : e);

    patchRaw();
    updateGutter();
    drawCaret();
    console.log('inserted', n, 'line(s) at row', at);
});