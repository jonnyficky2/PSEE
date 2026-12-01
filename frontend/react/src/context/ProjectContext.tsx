import * as React from 'react';

export interface Project {
  id: string;
  name: string;
  status: 'ACTIVE' | 'UNAVAILABLE' | 'ARCHIVED';
}

interface ProjectContextType {
  projects: Project[];
  activeProjectId: string | null;
  setActiveProjectId: (id: string | null) => void;
  loadProjects: () => Promise<void>;
  isLoading: boolean;
  error: string | null;
}

const ProjectContext = React.createContext<ProjectContextType | undefined>(undefined);

export const ProjectProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [projects, setProjects] = React.useState<Project[]>([]);
  const [activeProjectId, setActiveProjectId] = React.useState<string | null>(null);
  const [isLoading, setIsLoading] = React.useState<boolean>(false);
  const [error, setError] = React.useState<string | null>(null);

  const loadProjects = React.useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/projects');
      if (!response.ok) {
        throw new Error(`Failed to load projects: ${response.status} ${response.statusText}`);
      }
      const data = await response.json();
      setProjects(data);
    } catch (e: any) {
      console.error("Failed to load projects", e);
      setError(e?.message || 'Failed to load projects');
    } finally {
      setIsLoading(false);
    }
  }, []);

  return (
    <ProjectContext.Provider value={{ projects, activeProjectId, setActiveProjectId, loadProjects, isLoading, error }}>
      {children}
    </ProjectContext.Provider>
  );
};

export const useProjects = () => {
  const context = React.useContext(ProjectContext);
  if (!context) throw new Error('useProjects must be used within ProjectProvider');
  return context;
};
