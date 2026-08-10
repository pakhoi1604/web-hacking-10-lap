// state.js — Trạng thái tiến độ chung (chia sẻ giữa app.js, exploit.js, patch.js).
// Tách riêng để tránh phụ thuộc vòng và giữ localStorage một chỗ.

import { TASK_POINTS } from './payloads.js';

const STORAGE_KEY = 'lab01-ssti-progress';
export const STAGES = ['locate', 'understand', 'exploit', 'patch'];

// task*: 'todo' → 'leaked' (detector thấy rò rỉ) → 'solved' (nộp flag đúng).
// task1 không có flag: 'solved' = detector nhận diện engine.
const defaultState = () => ({
    visited: { locate: false, understand: false, exploit: false, patch: false },
    tasks: { task1: 'todo', task2: 'todo', task3: 'todo', task4: 'todo' },
    patchReplayed: false
});

let state = load();
const listeners = new Set();

function load() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return defaultState();
        const parsed = JSON.parse(raw);
        const base = defaultState();
        return {
            visited: { ...base.visited, ...(parsed.visited || {}) },
            tasks: { ...base.tasks, ...(parsed.tasks || {}) },
            patchReplayed: !!parsed.patchReplayed
        };
    } catch {
        return defaultState();
    }
}

function persist() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* private mode: bỏ qua */ }
}

function emit() {
    persist();
    for (const fn of listeners) fn(getSnapshot());
}

export function subscribe(fn) {
    listeners.add(fn);
    fn(getSnapshot());
    return () => listeners.delete(fn);
}

export function getSnapshot() {
    return {
        visited: { ...state.visited },
        tasks: { ...state.tasks },
        patchReplayed: state.patchReplayed,
        score: computeScore(),
        progress: computeProgress(),
        stageDone: computeStageDone()
    };
}

// ── Mutators ─────────────────────────────────────────────────────────────────
export function markVisited(stage) {
    if (stage in state.visited && !state.visited[stage]) {
        state.visited[stage] = true;
        emit();
    }
}

// Nâng cấp trạng thái task, không bao giờ hạ cấp (solved > leaked > todo).
const RANK = { todo: 0, leaked: 1, solved: 2 };
export function setTaskState(task, next) {
    if (!(task in state.tasks)) return;
    if (RANK[next] > RANK[state.tasks[task]]) {
        state.tasks[task] = next;
        emit();
    }
}

export function markPatchReplayed() {
    if (!state.patchReplayed) { state.patchReplayed = true; emit(); }
}

export function reset() {
    state = defaultState();
    emit();
}

// ── Derived ──────────────────────────────────────────────────────────────────
// Điểm được tính khi task ĐÃ RÒ RỈ (detector thấy) — rò rỉ chính là "khai thác
// thành công". Nộp flag đúng qua /check nâng lên 'solved' (xác nhận thêm) nhưng
// KHÔNG bắt buộc: flag /check là HMAC theo MSSV, khác chuỗi flag bị rò rỉ.
function computeScore() {
    let pts = 0;
    for (const [task, st] of Object.entries(state.tasks)) {
        if (RANK[st] >= RANK.leaked) pts += TASK_POINTS[task] || 0;
    }
    return pts;
}

// Mỗi stage hoàn thành khi:
//   locate/understand: đã xem; exploit: cả 4 task đã rò rỉ (>=leaked);
//   patch: đã xem diff + chạy lại payload chứng minh victim vẫn rò rỉ.
function computeStageDone() {
    const allExploitLeaked = ['task1', 'task2', 'task3', 'task4']
        .every((t) => RANK[state.tasks[t]] >= RANK.leaked);
    return {
        locate: state.visited.locate,
        understand: state.visited.understand,
        exploit: allExploitLeaked,
        patch: state.visited.patch && state.patchReplayed
    };
}

function computeProgress() {
    const done = computeStageDone();
    const n = STAGES.filter((s) => done[s]).length;
    return Math.round((n / STAGES.length) * 100);
}
