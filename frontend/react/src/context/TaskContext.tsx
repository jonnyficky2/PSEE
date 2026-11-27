import * as React from 'react';

export interface Task {
  id: string;
  projectId?: string | null;
  title: string;
  status: string;
}

interface TaskContextType {
  tasks: Task[];
  loadTasks: (projectId?: string) => Promise<void>;
}

const TaskContext = React.createContext<TaskContextType | undefined>(undefined);

export const TaskProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [tasks, setTasks] = React.useState<Task[]>([]);

  const loadTasks = async (projectId?: string) => {
    // Mock implementation for foundation phase
    // Real implementation will use /api/tasks?projectId=...
    console.log("Loading tasks for project:", projectId);
  };

  return (
    <TaskContext.Provider value={{ tasks, loadTasks }}>
      {children}
    </TaskContext.Provider>
  );
};

export const useTasks = () => {
  const context = React.useContext(TaskContext);
  if (!context) throw new Error('useTasks must be used within TaskProvider');
  return context;
};
