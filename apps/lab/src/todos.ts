import { useCallback, useEffect, useRef, useState } from "react";
import type { Todo, TodoList } from "./types";

const TODOS_URL = "/todos.json";

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object";
}

function isTodoShape(value: unknown): value is Record<string, unknown> {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === "string" &&
    typeof value.title === "string" &&
    typeof value.notes === "string" &&
    typeof value.done === "boolean" &&
    typeof value.createdAt === "string"
  );
}

function normalizeTodo(raw: Record<string, unknown>): Todo {
  const parentId =
    typeof raw.parentId === "string" && raw.parentId
      ? raw.parentId
      : typeof raw.clusterId === "string" && raw.clusterId
        ? raw.clusterId
        : null;
  return {
    id: raw.id as string,
    title: raw.title as string,
    notes: raw.notes as string,
    done: raw.done as boolean,
    createdAt: raw.createdAt as string,
    parentId,
    open: raw.open !== false,
  };
}

export function parseTodoList(data: unknown): TodoList {
  if (!isRecord(data) || !Array.isArray(data.todos)) return { todos: [] };
  const todos = data.todos.filter(isTodoShape).map(normalizeTodo);
  const ids = new Set(todos.map((t) => t.id));
  if (Array.isArray(data.clusters)) {
    for (const cluster of data.clusters) {
      if (!isRecord(cluster) || typeof cluster.id !== "string" || typeof cluster.name !== "string") continue;
      if (ids.has(cluster.id)) continue;
      todos.push({
        id: cluster.id,
        title: cluster.name,
        notes: "",
        done: false,
        createdAt: new Date().toISOString(),
        parentId: null,
        open: cluster.open !== false,
      });
      ids.add(cluster.id);
    }
  }
  return { todos };
}

export async function loadTodoList(): Promise<TodoList> {
  const res = await fetch(TODOS_URL, { cache: "no-store" });
  if (res.status === 404) return { todos: [] };
  if (!res.ok) throw new Error(`Could not load todos (${res.status})`);
  return parseTodoList(await res.json());
}

export async function saveTodoList(list: TodoList): Promise<void> {
  const res = await fetch(TODOS_URL, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: `${JSON.stringify({ todos: list.todos }, null, 2)}\n`,
  });
  if (!res.ok) throw new Error(`Could not save todos (${res.status})`);
}

function newId(): string {
  const c = globalThis.crypto;
  if (typeof c?.randomUUID === "function") {
    try {
      return c.randomUUID();
    } catch {
      // HTTP LAN origins are not secure contexts.
    }
  }
  if (typeof c?.getRandomValues === "function") {
    const bytes = new Uint8Array(16);
    c.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }
  return `t_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function createTodo(title: string, notes: string, parentId: string | null = null): Todo {
  return {
    id: newId(),
    title: title.trim(),
    notes: notes.trim(),
    done: false,
    createdAt: new Date().toISOString(),
    parentId,
    open: true,
  };
}

export function partitionTodos(todos: Todo[]) {
  return {
    open: todos.filter((t) => !t.done),
    done: todos.filter((t) => t.done),
  };
}

export function liveParentId(todo: Todo, todos: Todo[]): string | null {
  if (!todo.parentId) return null;
  const parent = todos.find((t) => t.id === todo.parentId);
  if (!parent || parent.done) return null;
  return parent.id;
}

export function openRoots(todos: Todo[]) {
  return todos.filter((t) => !t.done && !liveParentId(t, todos));
}

export function openChildren(todos: Todo[], parentId: string) {
  return todos.filter((t) => !t.done && t.parentId === parentId);
}

export function moveItems<T>(items: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= items.length || to >= items.length) {
    return items;
  }
  const next = [...items];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

export function assembleTodos(todos: Todo[]): Todo[] {
  const { done } = partitionTodos(todos);
  const roots = openRoots(todos);
  const nested = roots.flatMap((root) => [root, ...openChildren(todos, root.id)]);
  return [...nested, ...done];
}

export function useTodos() {
  const [todos, setTodos] = useState<Todo[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const gate = useRef({ pending: null as Todo[] | null, inflight: false });

  useEffect(() => {
    let cancelled = false;
    loadTodoList()
      .then((list) => {
        if (!cancelled) setTodos((prev) => (prev === null ? list.todos : prev));
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load todos");
          setTodos([]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const persist = useCallback((next: Todo[]) => {
    const assembled = assembleTodos(next);
    setTodos(assembled);
    const g = gate.current;
    g.pending = assembled;
    if (g.inflight) return;
    g.inflight = true;
    void (async () => {
      try {
        while (g.pending) {
          const payload = g.pending;
          g.pending = null;
          await saveTodoList({ todos: payload });
        }
        setSaveError(null);
      } catch (err: unknown) {
        setSaveError(err instanceof Error ? err.message : "Could not save todos");
      } finally {
        g.inflight = false;
        if (g.pending) persist(g.pending);
      }
    })();
  }, []);

  const create = useCallback(
    (title: string, notes: string, parentId: string | null = null) => {
      try {
        const todo = createTodo(title, notes, parentId);
        if (!todo.title) return false;
        persist([...(todos ?? []), todo]);
        return true;
      } catch (err: unknown) {
        setSaveError(err instanceof Error ? err.message : "Could not add todo");
        return false;
      }
    },
    [todos, persist],
  );

  const toggle = useCallback(
    (id: string) => {
      if (!todos) return;
      const item = todos.find((t) => t.id === id);
      if (!item) return;
      const { open, done } = partitionTodos(todos);
      if (item.done) {
        persist([...open, { ...item, done: false }, ...done.filter((t) => t.id !== id)]);
      } else {
        persist([...open.filter((t) => t.id !== id), ...done, { ...item, done: true }]);
      }
    },
    [todos, persist],
  );

  const remove = useCallback(
    (id: string) => {
      if (!todos) return;
      persist(
        todos
          .filter((t) => t.id !== id)
          .map((t) => (t.parentId === id ? { ...t, parentId: null } : t)),
      );
    },
    [todos, persist],
  );

  const update = useCallback(
    (id: string, patch: Partial<Pick<Todo, "title" | "notes" | "open">>) => {
      if (!todos) return;
      persist(
        todos.map((t) => {
          if (t.id !== id) return t;
          return {
            ...t,
            title: patch.title !== undefined ? patch.title.trim() || t.title : t.title,
            notes: patch.notes !== undefined ? patch.notes.trim() : t.notes,
            open: patch.open ?? t.open,
          };
        }),
      );
    },
    [todos, persist],
  );

  const applyTree = useCallback(
    (id: string, parentId: string | null, beforeId: string | null, afterId: string | null) => {
      if (!todos) return;
      const current = todos.find((t) => t.id === id);
      if (!current) return;
      if (parentId === id) return;
      if (parentId && openChildren(todos, id).length > 0) return;
      if (parentId && todos.some((t) => t.id === parentId && t.parentId === id)) return;

      const working = todos.map((t) => (t.id === id ? { ...t, parentId } : t));
      const sibs = parentId ? openChildren(working, parentId) : openRoots(working);
      const from = sibs.findIndex((t) => t.id === id);
      if (from === -1) {
        persist(working);
        return;
      }
      let to = sibs.length - 1;
      if (beforeId && beforeId !== id) {
        const i = sibs.findIndex((t) => t.id === beforeId);
        if (i >= 0) to = from < i ? i - 1 : i;
      } else if (afterId && afterId !== id) {
        const i = sibs.findIndex((t) => t.id === afterId);
        if (i >= 0) to = from < i ? i : i + 1;
      }
      const nextSibs = moveItems(sibs, from, to);
      const rest = working.filter((t) => !nextSibs.some((s) => s.id === t.id));
      persist([...rest.filter((t) => !t.done), ...nextSibs, ...rest.filter((t) => t.done)]);
    },
    [todos, persist],
  );

  const reorderSiblings = useCallback(
    (parentId: string | null, from: number, to: number) => {
      if (!todos) return;
      const group = parentId ? openChildren(todos, parentId) : openRoots(todos);
      const nextGroup = moveItems(group, from, to);
      if (nextGroup === group) return;
      const rest = todos.filter((t) => !nextGroup.some((g) => g.id === t.id));
      persist([...rest.filter((t) => !t.done), ...nextGroup, ...rest.filter((t) => t.done)]);
    },
    [todos, persist],
  );

  const reorderDone = useCallback(
    (from: number, to: number) => {
      if (!todos) return;
      const { open, done } = partitionTodos(todos);
      const next = moveItems(done, from, to);
      if (next === done) return;
      persist([...open, ...next]);
    },
    [todos, persist],
  );

  return {
    todos,
    error,
    saveError,
    create,
    toggle,
    remove,
    update,
    applyTree,
    reorderSiblings,
    reorderDone,
  };
}
