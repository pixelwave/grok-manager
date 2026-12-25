import {
  Fragment,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from "react";
import type { Todo } from "./types";
import { openChildren, openRoots, partitionTodos, useTodos } from "./todos";

const REORDER_MS = 140;

function shiftY(index: number, from: number, to: number, height: number) {
  if (from < to && index > from && index <= to) return -height;
  if (from > to && index >= to && index < from) return height;
  return 0;
}

function snapshotRects(root: HTMLElement) {
  const map = new Map<string, DOMRect>();
  for (const el of root.querySelectorAll<HTMLElement>("[data-todo-id]")) {
    const id = el.dataset.todoId;
    if (id) map.set(id, el.getBoundingClientRect());
  }
  return map;
}

function playFlip(root: HTMLElement, from: Map<string, DOMRect>) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  for (const el of root.querySelectorAll<HTMLElement>("[data-todo-id]")) {
    const id = el.dataset.todoId;
    if (!id) continue;
    const prev = from.get(id);
    if (!prev) continue;
    const dy = prev.top - el.getBoundingClientRect().top;
    if (Math.abs(dy) < 0.5) continue;
    el.style.transition = "none";
    el.style.transform = `translate3d(0, ${dy}px, 0)`;
    void el.offsetHeight;
    el.style.transition = `transform ${REORDER_MS}ms var(--ease)`;
    el.style.transform = "";
    const cleanup = (event: TransitionEvent) => {
      if (event.propertyName !== "transform") return;
      el.style.transition = "";
      el.removeEventListener("transitionend", cleanup);
    };
    el.addEventListener("transitionend", cleanup);
  }
}

function GripIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <circle cx="6" cy="3.5" r="1.1" />
      <circle cx="10" cy="3.5" r="1.1" />
      <circle cx="6" cy="8" r="1.1" />
      <circle cx="10" cy="8" r="1.1" />
      <circle cx="6" cy="12.5" r="1.1" />
      <circle cx="10" cy="12.5" r="1.1" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M3.5 8.5 6.5 11.5 12.5 4.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function EditableText({
  value,
  onCommit,
  className,
  placeholder,
  multiline = false,
  wrap = false,
  labelledBy,
  onEscape,
  autosize = true,
}: {
  value: string;
  onCommit: (next: string) => void;
  className: string;
  placeholder?: string;
  multiline?: boolean;
  wrap?: boolean;
  labelledBy?: string;
  onEscape?: () => void;
  autosize?: boolean;
}) {
  const [draft, setDraft] = useState(value);
  const [focused, setFocused] = useState(false);
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const shown = focused ? draft : value;
  const asArea = multiline || wrap;

  useLayoutEffect(() => {
    const el = areaRef.current;
    if (!el) return;
    if (!autosize) {
      el.style.height = "";
      return;
    }
    el.style.height = "0px";
    el.style.height = `${el.scrollHeight}px`;
  }, [shown, asArea, autosize]);

  function commit() {
    setFocused(false);
    if (draft !== value) onCommit(draft);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) {
    if (event.key === "Escape") {
      setDraft(value);
      setFocused(false);
      event.currentTarget.blur();
      onEscape?.();
      return;
    }
    if (event.key === "Enter" && (!multiline || event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      event.currentTarget.blur();
    }
  }

  const shared = {
    className,
    value: shown,
    placeholder,
    "aria-labelledby": labelledBy,
    onFocus: () => {
      setDraft(value);
      setFocused(true);
    },
    onBlur: commit,
    onChange: (event: { currentTarget: HTMLInputElement | HTMLTextAreaElement }) =>
      setDraft(event.currentTarget.value),
    onKeyDown,
  };

  if (asArea) {
    return <textarea ref={areaRef} rows={1} {...shared} />;
  }
  return <input type="text" {...shared} />;
}

function TodoItem({
  todo,
  index,
  dragging,
  expanded,
  indent,
  parent,
  childCount,
  dropMode,
  style,
  onToggle,
  onRemove,
  onUpdate,
  onReorder,
  onToggleExpand,
  onToggleFold,
  onCollapse,
  onDragStart,
  onDragMove,
  onDragEnd,
}: {
  todo: Todo;
  index: number;
  dragging: boolean;
  expanded: boolean;
  indent?: boolean;
  parent?: boolean;
  childCount?: number;
  dropMode?: "before" | "after" | "onto" | null;
  style?: CSSProperties;
  onToggle: () => void;
  onRemove: () => void;
  onUpdate: (patch: Pick<Todo, "title" | "notes">) => void;
  onReorder: (from: number, to: number) => void;
  onToggleExpand: () => void;
  onToggleFold?: () => void;
  onCollapse: () => void;
  onDragStart: (id: string, event: PointerEvent<HTMLButtonElement>) => void;
  onDragMove: (clientX: number, clientY: number) => void;
  onDragEnd: () => void;
}) {
  const titleId = useId();
  const notesId = useId();

  function onItemKeyDown(event: KeyboardEvent<HTMLLIElement>) {
    if (event.altKey && (event.key === "ArrowUp" || event.key === "ArrowDown")) {
      event.preventDefault();
      onReorder(index, event.key === "ArrowUp" ? index - 1 : index + 1);
      return;
    }
    if (event.key === "Escape" && expanded) {
      onCollapse();
    }
  }

  function onRowClick(event: MouseEvent<HTMLLIElement>) {
    const target = event.target as HTMLElement;
    if (target.closest("button, input, textarea")) return;
    if (parent) {
      onToggleFold?.();
      return;
    }
    onToggleExpand();
  }

  return (
    <li
      className={`todo-item${todo.done ? " is-done" : ""}${dragging ? " is-dragging" : ""}${expanded ? " is-expanded" : ""}${indent ? " cl-child" : ""}${parent ? " is-parent" : ""}${dropMode ? ` is-drop-${dropMode}` : ""}`}
      data-todo-id={todo.id}
      style={style}
      onKeyDown={onItemKeyDown}
      onClick={onRowClick}
    >
      <button
        type="button"
        className="todo-grip"
        aria-label={`Reorder ${todo.title}`}
        onPointerDown={(event) => onDragStart(todo.id, event)}
        onPointerMove={(event) => onDragMove(event.clientX, event.clientY)}
        onPointerUp={onDragEnd}
        onPointerCancel={onDragEnd}
      >
        <GripIcon />
      </button>
      {parent ? (
        <button
          type="button"
          className="cl-fold"
          aria-expanded={todo.open}
          aria-label={todo.open ? `Collapse ${todo.title}` : `Expand ${todo.title}`}
          onClick={onToggleFold}
        >
          <svg className={`chevron${todo.open ? " is-open" : ""}`} viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path
              d="M6 3.5 11 8 6 12.5"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      ) : null}
      {parent ? null : (
        <button
          type="button"
          className={`todo-check${todo.done ? " is-done" : ""}`}
          aria-pressed={todo.done}
          aria-label={todo.done ? `Mark ${todo.title} as open` : `Mark ${todo.title} as done`}
          onClick={onToggle}
        >
          <CheckIcon />
        </button>
      )}
      <div className="todo-body">
        <label id={titleId} className="sr-only">
          Title
        </label>
        <div className="todo-title-row">
          <EditableText
            className="todo-title-field"
            value={todo.title}
            labelledBy={titleId}
            onCommit={(title) => onUpdate({ title, notes: todo.notes })}
            onEscape={onCollapse}
          />
          {!parent && !expanded && todo.notes.trim() ? (
            <span className="note-mark note-mark--accent" aria-hidden="true">
              <span className="note-mark-dot" />
            </span>
          ) : null}
        </div>
        {parent ? null : (
        <div className={`todo-notes-wrap${expanded ? " is-open" : ""}`}>
          <div className="todo-notes-inner">
            <label id={notesId} className="sr-only">
              Notes
            </label>
            <EditableText
              className="todo-notes-field"
              value={todo.notes}
              placeholder="Notes"
              labelledBy={notesId}
              multiline
              onCommit={(notes) => onUpdate({ title: todo.title, notes })}
              onEscape={onCollapse}
            />
          </div>
        </div>
        )}
      </div>
      <div className="todo-actions">
        {parent ? <span className="todo-count">{childCount}</span> : null}
        <button type="button" className="todo-icon-btn todo-delete" aria-label={`Delete ${todo.title}`} onClick={onRemove}>
          <CloseIcon />
        </button>
      </div>
    </li>
  );
}

type DropMode = "before" | "after" | "onto";

function hitMode(y: number, top: number, height: number, allowOnto: boolean): DropMode {
  const rel = (y - top) / Math.max(height, 1);
  if (allowOnto && rel >= 0.28 && rel <= 0.72) return "onto";
  return rel < 0.5 ? "before" : "after";
}

export default function TodoBoard() {
  const { todos, error, saveError, create, toggle, remove, update, applyTree, reorderSiblings, reorderDone } =
    useTodos();
  const [draft, setDraft] = useState("");
  const [childDraft, setChildDraft] = useState<Record<string, string>>({});
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [completedOpen, setCompletedOpen] = useState(false);
  const boardRef = useRef<HTMLElement>(null);
  const [drag, setDrag] = useState<{
    id: string;
    from: number;
    to: number;
    height: number;
    offsetY: number;
    list: "open" | "done";
    dropId: string | null;
    dropMode: DropMode | null;
  } | null>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const doneListRef = useRef<HTMLUListElement>(null);
  const dragRef = useRef(drag);
  const originYRef = useRef(0);
  const moveYRef = useRef(0);
  const rafRef = useRef(0);
  const flipFrom = useRef<Map<string, DOMRect> | null>(null);
  const flipRoot = useRef<HTMLElement | null>(null);
  const [flipTick, setFlipTick] = useState(0);
  dragRef.current = drag;

  const list = todos ?? [];
  const { done } = partitionTodos(list);
  const roots = openRoots(list);
  const doneView = [...done].reverse();
  const openCount = list.filter((t) => !t.done).length;

  type Flat = { todo: Todo; indent: boolean; parent: boolean; childCount: number; index: number; total: number; parentId: string | null };
  const flat: Flat[] = [];
  for (const root of roots) {
    const kids = openChildren(list, root.id);
    const isParent = kids.length > 0;
    flat.push({
      todo: root,
      indent: false,
      parent: isParent,
      childCount: kids.length,
      index: roots.findIndex((t) => t.id === root.id),
      total: roots.length,
      parentId: null,
    });
    if (isParent && root.open) {
      kids.forEach((child, i) => {
        flat.push({
          todo: child,
          indent: true,
          parent: false,
          childCount: 0,
          index: i,
          total: kids.length,
          parentId: root.id,
        });
      });
    }
  }

  useEffect(() => {
    if (!expandedId) return;
    const onPointerDown = (event: Event) => {
      const root = boardRef.current;
      if (!root || root.contains(event.target as Node)) return;
      setExpandedId(null);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [expandedId]);

  useLayoutEffect(() => {
    const from = flipFrom.current;
    const root = flipRoot.current;
    if (!from || !root) return;
    flipFrom.current = null;
    playFlip(root, from);
  }, [todos, flipTick]);

  function commitDraft() {
    if (!draft.trim()) return;
    if (create(draft, "")) {
      setDraft("");
      setExpandedId(null);
    }
  }

  function commitChildDraft(parentId: string) {
    const value = childDraft[parentId] ?? "";
    if (!value.trim()) return;
    if (create(value, "", parentId)) {
      setChildDraft((prev) => ({ ...prev, [parentId]: "" }));
    }
  }

  function onDragStart(id: string, listName: "open" | "done", event: PointerEvent<HTMLButtonElement>) {
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const group = listName === "open" ? flat.map((f) => f.todo) : doneView;
    const from = group.findIndex((t) => t.id === id);
    if (from === -1) return;
    const el = (listName === "open" ? listRef.current : doneListRef.current)?.querySelector<HTMLElement>(
      `[data-todo-id="${id}"]`,
    );
    originYRef.current = event.clientY;
    moveYRef.current = event.clientY;
    setDrag({
      id,
      from,
      to: from,
      height: el?.getBoundingClientRect().height ?? 42,
      offsetY: 0,
      list: listName,
      dropId: null,
      dropMode: null,
    });
  }

  function applyOpenHit(clientY: number) {
    const live = dragRef.current;
    if (!live || live.list !== "open" || !listRef.current) return;
    const dragged = list.find((t) => t.id === live.id);
    const draggingParent = Boolean(dragged && openChildren(list, dragged.id).length);
    const items = [...listRef.current.querySelectorAll<HTMLElement>("[data-todo-id]")];
    const targets = items.filter((el) => el.dataset.todoId !== live.id);
    let dropId: string | null = null;
    let dropMode: DropMode | null = null;
    for (const el of targets) {
      const box = el.getBoundingClientRect();
      if (clientY < box.top || clientY > box.bottom) continue;
      const id = el.dataset.todoId;
      if (!id) continue;
      const row = flat.find((f) => f.todo.id === id);
      if (!row) continue;
      if (row.parentId === live.id) continue;
      const allowOnto = !draggingParent && !row.indent;
      dropId = id;
      dropMode = hitMode(clientY, box.top, box.height, allowOnto);
      if (row.indent && dropMode === "onto") dropMode = "after";
      if (draggingParent && dropMode === "onto") dropMode = clientY < box.top + box.height / 2 ? "before" : "after";
      break;
    }
    const offsetY = clientY - originYRef.current;
    setDrag((prev) => {
      if (!prev) return prev;
      if (prev.offsetY === offsetY && prev.dropId === dropId && prev.dropMode === dropMode) return prev;
      return { ...prev, offsetY, dropId, dropMode };
    });
  }

  function applyDoneHit(clientY: number) {
    const live = dragRef.current;
    if (!live || live.list !== "done" || !doneListRef.current) return;
    const items = [...doneListRef.current.querySelectorAll<HTMLElement>("[data-todo-id]")];
    let to = items.length - 1;
    for (let i = 0; i < items.length; i++) {
      const box = items[i].getBoundingClientRect();
      if (clientY < box.top + box.height / 2) {
        to = i;
        break;
      }
    }
    const offsetY = clientY - originYRef.current;
    setDrag((prev) => {
      if (!prev) return prev;
      if (prev.to === to && prev.offsetY === offsetY) return prev;
      return { ...prev, to, offsetY };
    });
  }

  function onDragMove(_clientX: number, clientY: number) {
    if (!dragRef.current) return;
    moveYRef.current = clientY;
    if (rafRef.current) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = 0;
      if (dragRef.current?.list === "open") applyOpenHit(moveYRef.current);
      else applyDoneHit(moveYRef.current);
    });
  }

  function onDragEnd() {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    const live = dragRef.current;
    const root = live?.list === "open" ? listRef.current : doneListRef.current;
    if (live && root) {
      flipFrom.current = snapshotRects(root);
      flipRoot.current = root;
      if (live.list === "done" && live.from !== live.to) {
        reorderDone(done.length - 1 - live.from, done.length - 1 - live.to);
      }
      if (live.list === "open" && live.dropId && live.dropMode) {
        const target = list.find((t) => t.id === live.dropId);
        if (target) {
          const targetParent = liveParentIdSafe(target);
          if (live.dropMode === "onto") {
            applyTree(live.id, target.id, null, null);
          } else if (targetParent) {
            applyTree(
              live.id,
              targetParent,
              live.dropMode === "before" ? target.id : null,
              live.dropMode === "after" ? target.id : null,
            );
          } else {
            applyTree(
              live.id,
              null,
              live.dropMode === "before" ? target.id : null,
              live.dropMode === "after" ? target.id : null,
            );
          }
        }
      }
      setFlipTick((n) => n + 1);
    }
    setDrag(null);
  }

  function liveParentIdSafe(todo: Todo) {
    if (!todo.parentId) return null;
    const parent = list.find((t) => t.id === todo.parentId);
    if (!parent || parent.done) return null;
    return parent.id;
  }

  function renderOpenItem(row: Flat) {
    const dragging = drag?.list === "open" && drag.id === row.todo.id;
    const style: CSSProperties | undefined = dragging ? { transform: `translate3d(0, ${drag.offsetY}px, 0)` } : undefined;
    const dropMode = drag?.list === "open" && drag.dropId === row.todo.id ? drag.dropMode : null;
    return (
      <TodoItem
        key={row.todo.id}
        todo={row.todo}
        index={row.index}
        dragging={Boolean(dragging)}
        expanded={expandedId === row.todo.id}
        indent={row.indent}
        parent={row.parent}
        childCount={row.childCount}
        dropMode={dropMode}
        style={style}
        onToggle={() => {
          if (expandedId === row.todo.id) setExpandedId(null);
          toggle(row.todo.id);
        }}
        onRemove={() => {
          if (expandedId === row.todo.id) setExpandedId(null);
          remove(row.todo.id);
        }}
        onUpdate={(patch) => update(row.todo.id, patch)}
        onReorder={(from, to) => reorderSiblings(row.parentId, from, to)}
        onToggleExpand={() => setExpandedId(row.todo.id)}
        onToggleFold={() => update(row.todo.id, { open: !row.todo.open })}
        onCollapse={() => setExpandedId((cur) => (cur === row.todo.id ? null : cur))}
        onDragStart={(id, event) => onDragStart(id, "open", event)}
        onDragMove={onDragMove}
        onDragEnd={onDragEnd}
      />
    );
  }

  return (
    <section ref={boardRef} className="todo-board" aria-labelledby="todo-heading">
      <header className="todo-header">
        <h2 id="todo-heading" className="todo-heading">
          Todos
        </h2>
        {todos && todos.length > 0 ? (
          <span className="todo-count">
            {openCount} open
          </span>
        ) : null}
      </header>

      {error ? <p className="todo-status lab-error">{error}</p> : null}
      {saveError ? <p className="todo-status lab-error">{saveError}</p> : null}
      {todos === null && !error ? <p className="todo-status">Loading todos…</p> : null}

      {flat.length > 0 ? (
        <ul ref={listRef} className={`todo-list${drag?.list === "open" ? " is-reordering" : ""}`}>
          {roots.map((root) => {
            const row = flat.find((f) => f.todo.id === root.id);
            if (!row) return null;
            const kids = openChildren(list, root.id);
            if (!row.parent || !root.open) return renderOpenItem(row);
            return (
              <Fragment key={root.id}>
                {renderOpenItem(row)}
                {kids.map((child) => {
                  const childRow = flat.find((f) => f.todo.id === child.id);
                  return childRow ? renderOpenItem(childRow) : null;
                })}
                <li className="todo-new cl-child">
                  <span className="todo-new-spacer" aria-hidden="true" />
                  <span className="todo-check todo-check-ghost" aria-hidden="true" />
                  <input
                    className="todo-new-field"
                    type="text"
                    value={childDraft[root.id] ?? ""}
                    placeholder="New todo"
                    aria-label={`New todo in ${root.title}`}
                    autoComplete="off"
                    onChange={(event) => setChildDraft((prev) => ({ ...prev, [root.id]: event.target.value }))}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        commitChildDraft(root.id);
                      }
                      if (event.key === "Escape") {
                        setChildDraft((prev) => ({ ...prev, [root.id]: "" }));
                        event.currentTarget.blur();
                      }
                    }}
                    onFocus={() => setExpandedId(null)}
                    onBlur={() => commitChildDraft(root.id)}
                  />
                </li>
              </Fragment>
            );
          })}
        </ul>
      ) : null}

      {done.length > 0 ? (
        <div className="todo-completed">
          <button
            type="button"
            className="todo-completed-toggle"
            aria-expanded={completedOpen}
            onClick={() => {
              setExpandedId(null);
              setCompletedOpen((openNow) => !openNow);
            }}
          >
            <svg
              className={`chevron${completedOpen ? " is-open" : ""}`}
              viewBox="0 0 16 16"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M6 3.5 11 8 6 12.5"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span className="todo-new-spacer" aria-hidden="true" />
            <span className="todo-completed-label">COMPLETED</span>
            <span className="todo-count">{done.length}</span>
          </button>
          <div className={`todo-completed-wrap${completedOpen ? " is-open" : ""}`}>
            <div className="todo-completed-inner">
              <ul ref={doneListRef} className={`todo-list${drag?.list === "done" ? " is-reordering" : ""}`}>
                {doneView.map((todo, index) => {
                  const dragging = drag?.list === "done" && drag.id === todo.id;
                  let style: CSSProperties | undefined;
                  if (drag?.list === "done") {
                    if (dragging) style = { transform: `translate3d(0, ${drag.offsetY}px, 0)` };
                    else {
                      const y = shiftY(index, drag.from, drag.to, drag.height);
                      if (y) style = { transform: `translate3d(0, ${y}px, 0)` };
                    }
                  }
                  return (
                    <TodoItem
                      key={todo.id}
                      todo={todo}
                      index={index}
                      dragging={Boolean(dragging)}
                      expanded={expandedId === todo.id}
                      style={style}
                      onToggle={() => {
                        if (expandedId === todo.id) setExpandedId(null);
                        toggle(todo.id);
                      }}
                      onRemove={() => {
                        if (expandedId === todo.id) setExpandedId(null);
                        remove(todo.id);
                      }}
                      onUpdate={(patch) => update(todo.id, patch)}
                      onReorder={(from, to) => reorderDone(done.length - 1 - from, done.length - 1 - to)}
                      onToggleExpand={() => setExpandedId(todo.id)}
                      onCollapse={() => setExpandedId((cur) => (cur === todo.id ? null : cur))}
                      onDragStart={(id, event) => onDragStart(id, "done", event)}
                      onDragMove={onDragMove}
                      onDragEnd={onDragEnd}
                    />
                  );
                })}
              </ul>
            </div>
          </div>
        </div>
      ) : null}

      <div className="todo-new">
        <span className="todo-new-spacer" aria-hidden="true" />
        <span className="todo-check todo-check-ghost" aria-hidden="true" />
        <input
          className="todo-new-field"
          type="text"
          value={draft}
          placeholder="New todo"
          aria-label="New todo"
          autoComplete="off"
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              commitDraft();
            }
            if (event.key === "Escape") {
              setDraft("");
              event.currentTarget.blur();
            }
          }}
          onFocus={() => setExpandedId(null)}
          onBlur={commitDraft}
        />
      </div>
    </section>
  );
}
