function getel(id) { return document.getElementById(id); }

function resetWebrunner() {
    fetch(window.location.pathname, {
        method: "RESET",
        body: ""
    }).then(r => r.text()).then(html => {
        window.location.reload();
    });
}

function apply_theme(el, css) {
    css.split(';').forEach(rule => {
        const [prop, val] = rule.split(':');
        if(prop && val) el.style.setProperty(prop.trim(), val.trim());
    });
}

function fill_capture(run, ...args) {
    for (const arg of args) {
        run = run.replace('[ANY]',arg);
    }
    return run;
}

function clean_ats(instr) {
    return instr.replace(/@/g, '&at;');
}

function escape_ats(instr) {
    return instr.replace(/@/g, '&at;');
}
function unescape_ats(instr) {
    return instr.replace(/&at;/g, '@');
}


function getCursorOffset(el) {
    const sel = window.getSelection();
    if(!sel.rangeCount) return null;

    const range = sel.getRangeAt(0);
    const parent = range.startContainer?.parentElement;

    let offset = range.startOffset;

    for(const child of el.children) {
        if(child === parent)
            break;
        offset += child.innerText.length;
    }

    return offset;
}

function setCursorOffset(el, offset) {
    const sel = window.getSelection();
    const range = document.createRange();
    let remaining = offset;
    
    for(const child of el.children) {

        const len = child.innerText.length;
        if(remaining-len==1) {
            remaining-=1;
        }
        if(remaining <= len) {
            const text = child.firstChild;
            if(text) {
                range.setStart(text, remaining);
                range.collapse(true);

                sel.removeAllRanges();
                sel.addRange(range);
            }
            return;
        }
        remaining -= len;
    }
}


function read_run_response(response) {
    if(!response) {return};
    var to_return = '';
    const instructions = response.split('@');
    instructions.forEach(instr => {
        instr = unescape_ats(instr);
        if(instr.startsWith('FRAG ')) {
            const space = instr.indexOf(' ', 5);
            const target = instr.slice(5, space);
            const content = instr.slice(space + 1);
            document.querySelectorAll('#'+target).forEach(el => {
                if(el.dataset.frag=="inner") {;
                    el.innerHTML = content;
                } else {
                    el.outerHTML = content;
                }
                document.querySelectorAll('#'+target+' script').forEach(old => {
                    const script = document.createElement('script');
                    script.textContent = old.textContent;
                    document.body.appendChild(script);
                    document.body.removeChild(script);
                });
            });
        } else if(instr.startsWith('LOG ')) {
            console.log('[TwigSnap]', instr.slice(4));
        } else if(instr === 'RELOAD') {
            window.location.reload();
        } else if(instr.startsWith('RUN ')) {
            console.log('RUNNING:'+instr);
            eval(instr.slice(4));
        } else if(instr.startsWith('RETURN ')) {
            to_return+=instr.slice(7);
        }
    });
    return to_return;
}

async function run(ptr, ...captures) {
    captures = await Promise.all(captures);

    const body = [ptr, ...captures].join('@');
    
    if(window.ws && window.ws.readyState === WebSocket.OPEN) {
        window.ws.send('RUN ' + body);
        return;
    }

    const response = await fetch(window.location.pathname, {
        method: 'RUN',
        body: body
    });

    return read_run_response(await response.text());
}
function emit_reload(el) {
    fetch(window.location.pathname, {
        method: 'JSRELOAD',
        body: el.dataset.ptr
    }).then(r => r.text()).then(response => {
        return read_run_response(response);
    });
}

function make_snap(el) {
    el.joint = null;
    el.unlockJoint = false;
    el.snap_children = [];
    el.snap_parent = null;

    el.updateTransform = function() {
        let doUpdate = true;
        if(!this.unlockJoint && this.joint) {
            doUpdate = this.joint();
        }
        for(const c of this.snap_children) {
            c.updateTransform();
        }
        if(!doUpdate) return;
    };

    el.addSnapChild = function(child) {
        make_snap(child);
        child.snap_parent = this;
        this.snap_children.push(child);
    };

    return el;
}

const snap_roots = [];

function make_snap_root(el) {
    make_snap(el);
    el.joint = function() {return true;}
    snap_roots.push(el);
    return el;
}

function update_all_transforms() {
    for(const root of snap_roots) {
        root.updateTransform();
    }
}

window.addEventListener('resize', update_all_transforms);
window.addEventListener('scroll', update_all_transforms, true);
window.addEventListener('load', update_all_transforms);

function makeDraggable(el, options = {}) {
    let dragging = false;
    let pointerId = null;

    let startX = 0;
    let startY = 0;

    let startLeft = 0;
    let startTop = 0;

    el.style.touchAction = 'none';

    el.addEventListener('pointerdown', e => {
        if(e.button !== 0) return;

        if(options.ignore&&e.target.closest(options.ignore)) return;

        e.preventDefault();
        e.stopPropagation();

        dragging = true;
        pointerId = e.pointerId;

        startX = e.clientX;
        startY = e.clientY;

        startLeft = el.offsetLeft;
        startTop = el.offsetTop;

        el.style.left = startLeft + 'px';
        el.style.top = startTop + 'px';

        if(options.grabCursor !== false) {
            el.style.cursor = 'grabbing';
        }

        el.setPointerCapture(pointerId);

        if(options.onStart) {
            options.onStart(el, e);
        }
    });

    el.addEventListener('pointermove', e => {
        if(!dragging || e.pointerId !== pointerId) return;

        const dx = e.clientX - startX;
        const dy = e.clientY - startY;

        el.style.left = (startLeft + dx) + 'px';
        el.style.top = (startTop + dy) + 'px';

        if(options.onMove) {
            options.onMove(el, e);
        }
    });

    function stopDrag(e) {
        if(!dragging || e.pointerId !== pointerId) return;

        dragging = false;
        pointerId = null;

        if(options.grabCursor !== false) {
            el.style.cursor = 'grab';
        }

        if(options.onEnd) {
            options.onEnd(el, e);
        }
    }

    el.addEventListener('pointerup', stopDrag);
    el.addEventListener('pointercancel', stopDrag);
}

// let mouse_x = 0;
// let mouse_y = 0;
// document.addEventListener('mousemove', (e) => {
//     mouse_x = e.clientX;
//     mouse_y = e.clientY;
//     update_all_transforms();
// });

function fragthree(target, instruction, content) {
    fetch(window.location.pathname, {
        method: "FRAG",
        body: target+" "+instruction+" "+content
    })
    .then(r => r.text())
    .then(html => {
        document.getElementById(target).outerHTML = html;
        document.querySelectorAll('#'+target+' script').forEach(old => {
            const script = document.createElement('script');
            script.textContent = old.textContent;
            old.replaceWith(script);
        });
    });
}

function goTo(route) {
    window.location.href = route;
}


function frag(target, instruction = "") {
    fetch(window.location.pathname, {
        method: "FRAG",
        body: target + (instruction ? " " + instruction : "")
    })
    .then(r => r.text())
    .then(html => {
        document.getElementById(target).outerHTML = html;
    });
}

function post(body) {
    fetch(window.location.pathname, {
        method: "POST",
        body: body
    })
}
async function postAsset(file) {
    const header = `ASSET ${file.type}\n`;

    const payload = new Blob(
        [header, file],
        { type: "application/octet-stream" }
    );

    if(window.ws &&window.ws.readyState === WebSocket.OPEN) {
        const wsPayload = new Blob([
            "POST ",
            payload
        ]);
        window.ws.send(wsPayload);
        return;
    }

    const response = await fetch(window.location.href, {
        method: "POST",
        headers: {
            "Content-Type": "application/octet-stream"
        },
        body: payload
    });

    if(!response.ok) {
        throw new Error(
            `Asset POST failed: ${response.status}`
        );
    }

    return response.text();
}

function cell_post(input, label, col, row, target) {
    fetch(window.location.pathname, {
        method: "POST",
        body: label + " " + col + " " + row + " " + target + " " + input.value
    }).then(() => frag(target));
}

function postForm(fields) {
    const form = document.createElement('form');
    form.method = 'POST';
    form.action = window.location.pathname;
    Object.entries(fields).forEach(([k,v]) => {
        const input = document.createElement('input');
        input.name = k; input.value = v;
        form.appendChild(input);
    });
    document.body.appendChild(form);
    form.submit();
}




function pick_target(selector, attribute, color = 'green') {
    return new Promise(resolve => {
        const nodes = [...document.querySelectorAll(selector)];
        if (nodes.length === 0) {
            resolve('');
            return;
        }
        const previous = nodes.map(node => ({
            outline: node.style.outline,
            cursor: node.style.cursor
        }));
        nodes.forEach(node => {
            node.style.outline = '3px solid ' + color;
            node.style.cursor = 'crosshair';
        });
        function finish(result) {
            document.removeEventListener('click', handler, true);
            document.removeEventListener('keydown', keyhandler, true);

            nodes.forEach((node, i) => {
                node.style.outline = previous[i].outline;
                node.style.cursor = previous[i].cursor;
            });

            resolve(result);
        }
        function handler(e) {
            const node = e.target.closest(selector);

            if (!node) return;

            e.preventDefault();
            e.stopPropagation();

            finish(node.getAttribute(attribute) || '');
        }
        function keyhandler(e) {
            if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                finish('');
            }
        }
        document.addEventListener('click', handler, true);
        document.addEventListener('keydown', keyhandler, true);
    });
}