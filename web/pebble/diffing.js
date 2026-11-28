let prevText = '';
const enc = new TextEncoder();

function findRegions(oldMiddle, newMiddle, start) {
    const oldCount = oldMiddle.length;
    const newCount = newMiddle.length;

    const common = [];
    for(let i = 0; i <= oldCount; i++) {
        common.push(new Array(newCount + 1).fill(0));
    }
    for(let i = oldCount - 1; i >= 0; i--) {
        for(let j = newCount - 1; j >= 0; j--) {
            if(oldMiddle[i] === newMiddle[j]) {
                common[i][j] = common[i+1][j+1] + 1;
            } else if(common[i+1][j] >= common[i][j+1]) {
                common[i][j] = common[i+1][j];
            } else {
                common[i][j] = common[i][j+1];
            }
        }
    }

    const regions = [];
    let region = null;
    let i = 0;
    let j = 0;
    while(i < oldCount || j < newCount) {
        const bothHaveLines = i < oldCount && j < newCount;
        if(bothHaveLines && oldMiddle[i] === newMiddle[j]) {
            if(region !== null) {
                regions.push(region);
                region = null;
            }
            i++;
            j++;
        } else {
            if(region === null) {
                region = { line: start + i, removed: 0, added: [] };
            }
            const canInsert = j < newCount;
            const insertingIsBetter = (i === oldCount) || (canInsert && common[i][j+1] >= common[i+1][j]);
            if(canInsert && insertingIsBetter) {
                region.added.push(newMiddle[j]);
                j++;
            } else {
                region.removed++;
                i++;
            }
        }
    }
    if(region !== null) {
        regions.push(region);
    }
    return regions;
}

function toChunks(oldLines, regions) {
    const chunks = [];
    for(let r = 0; r < regions.length; r++) {
        const region = regions[r];

        if(region.removed === region.added.length) {
            for(let k = 0; k < region.removed; k++) {
                chunks.push({
                    line: region.line + k,
                    oldText: oldLines[region.line + k] + '\n',
                    newText: region.added[k] + '\n'
                });
            }
        } else {
            let oldText = '';
            for(let k = 0; k < region.removed; k++) {
                oldText += oldLines[region.line + k] + '\n';
            }
            let newText = '';
            for(let k = 0; k < region.added.length; k++) {
                newText += region.added[k] + '\n';
            }
            chunks.push({ line: region.line, oldText: oldText, newText: newText });
        }
    }
    return chunks;
}

function trimChunk(oldText, newText) {
    const limit = Math.min(oldText.length, newText.length);

    let prefix = 0;
    while(prefix < limit && oldText[prefix] === newText[prefix]) {
        prefix++;
    }

    let suffix = 0;
    while(suffix < limit - prefix && oldText[oldText.length - 1 - suffix] === newText[newText.length - 1 - suffix]) {
        suffix++;
    }

    return {
        prefix: prefix,
        removedChars: oldText.length - prefix - suffix,
        text: newText.slice(prefix, newText.length - suffix)
    };
}

function endOf(text) {
    const parts = text.split('\\n');
    return { lines: parts.length - 1, col: parts[parts.length - 1].length };
}

function buildEdits(oldLines, regions) {
    const chunks = toChunks(oldLines, regions);
    const edits = [];

    let theDiff = '';
    let lineShift = 0;     //lines added minus removed so far
    let colShift = 0;      //columns added minus removed on colShiftLine
    let colShiftLine = -1; //the old line that colShift applies to

    for(let c = 0; c < chunks.length; c++) {
        const chunk = chunks[c];
        const trimmed = trimChunk(chunk.oldText, chunk.newText);
        if(trimmed.removedChars === 0 && trimmed.text.length === 0) {
            continue;
        }

        const start = endOf(chunk.oldText.slice(0, trimmed.prefix));
        const end = endOf(chunk.oldText.slice(0, trimmed.prefix + trimmed.removedChars));
        const oldStartLine = chunk.line + start.lines;
        const oldEndLine = chunk.line + end.lines;

        const startLine = oldStartLine + lineShift;
        const startCol = start.col + (oldStartLine === colShiftLine ? colShift : 0);
        const endLine = oldEndLine + lineShift;
        const endCol = end.col + (oldEndLine === colShiftLine ? colShift : 0);

        const inserted = endOf(trimmed.text);
        let newEndLine = startLine + inserted.lines;
        let newEndCol = inserted.col;
        if(inserted.lines === 0) {
            newEndCol = startCol + inserted.col;
        }

        lineShift = newEndLine - oldEndLine;
        colShift = newEndCol - end.col;
        colShiftLine = oldEndLine;

        edits.push({
            oldStart: { line: oldStartLine, col: start.col },
            oldEnd:   { line: oldEndLine,   col: end.col },
            start:    { line: startLine,    col: startCol }, 
            end:      { line: endLine,      col: endCol },
            text:     trimmed.text
        });
    }
    return edits;
}

function diffText(oldText, newText) {
    const oldLines = (oldText + '\n').split('\n');
    const newLines = (newText + '\n').split('\n');

    let start = 0;
    while(start < oldLines.length && start < newLines.length && oldLines[start] === newLines[start]) {
        start++;
    }

    let oldEnd = oldLines.length;
    let newEnd = newLines.length;
    while(oldEnd > start && newEnd > start && oldLines[oldEnd-1] === newLines[newEnd-1]) {
        oldEnd--;
        newEnd--;
    }

    const oldMiddle = oldLines.slice(start, oldEnd);
    const newMiddle = newLines.slice(start, newEnd);

    let regions = [];
    if(oldMiddle.length * newMiddle.length > 4000000) {
        regions.push({ line: start, removed: oldMiddle.length, added: newMiddle });
    } else {
        regions = findRegions(oldMiddle, newMiddle, start);
    }
    return buildEdits(oldLines, regions);
}

