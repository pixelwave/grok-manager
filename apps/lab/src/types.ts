export type Build = {
  id: string;
  date: string;
  seq: number;
  notes: string;
};

export type Milestone = {
  id: string;
  name: string;
  status: "active" | "complete";
  builds: Build[];
};

export type Registry = {
  currentMilestone: string;
  milestones: Milestone[];
};

export type Todo = {
  id: string;
  title: string;
  notes: string;
  done: boolean;
  createdAt: string;
  parentId: string | null;
  open: boolean;
};

export type TodoList = {
  todos: Todo[];
};
