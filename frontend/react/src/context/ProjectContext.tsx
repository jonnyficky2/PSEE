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
}

const ProjectContext = React.createContext<ProjectContextType | undefined>(undefined);

export const ProjectProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [projects, setProjects] = React.useState<Project[]>([]);
  const [activeProjectId, setActiveProjectId] = React.useState<string | null>(null);

  const loadProjects = async () => {
    // In a real app, use existing API client here
    try {
        const response = await fetch('/api/projects');
        const data = await response.json();
        setProjects(data);
    } catch (e) {
        console.error("Failed to load projects", e);
    }
  };

  return (
    <ProjectContext.Provider value={{ projects, activeProjectId, setActiveProjectId, loadProjects }}>
      {children}
    </ProjectContext.Provider>
  );
};

export const useProjects = () => {
  const context = React.useContext(ProjectContext);
  if (!context) throw new Error('useProjects must be used within ProjectProvider');
  return context;
};
