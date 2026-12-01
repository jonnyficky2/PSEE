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
  isLoading: boolean;
}

const TaskContext = React.createContext<TaskContextType | undefined>(undefined);

export const TaskProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [tasks, setTasks] = React.useState<Task[]>([]);
  const [isLoading, setIsLoading] = React.useState<boolean>(false);

  const loadTasks = React.useCallback(async (projectId?: string) => {
    setIsLoading(true);
    try {
      console.log("Loading tasks for project:", projectId);
      // Placeholder foundation
    } finally {
      setIsLoading(false);
    }
  }, []);

  return (
    <TaskContext.Provider value={{ tasks, loadTasks, isLoading }}>
      {children}
    </TaskContext.Provider>
  );
};

export const useTasks = () => {
  const context = React.useContext(TaskContext);
  if (!context) throw new Error('useTasks must be used within TaskProvider');
  return context;
};
