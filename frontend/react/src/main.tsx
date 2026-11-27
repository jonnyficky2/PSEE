import React from 'react';
import ReactDOM from 'react-dom/client';
import { Zap, Layers, Boxes } from 'lucide-react';
import { Button } from './components/ui/Button';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from './components/ui/Card';
import { ProjectProvider, useProjects } from './context/ProjectContext';
import { TaskProvider, useTasks } from './context/TaskContext';
import './styles.css';

function FoundationPanel() {
  const { projects, activeProjectId, setActiveProjectId, loadProjects } = useProjects();
  const { loadTasks } = useTasks();

  React.useEffect(() => {
    loadProjects().then(() => loadTasks());
  }, [loadProjects, loadTasks]);

  return (
    <div className="min-h-screen bg-background text-slate-100 flex flex-col items-center justify-center p-6">
      <div className="max-w-2xl w-full bg-surface border border-border rounded-xl p-8 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-amber-glow via-amber-yellow to-amber-orange" />
        <div className="flex items-center gap-3 mb-6">
          <Zap className="w-6 h-6 text-amber-glow" aria-hidden="true" />
          <h1 className="text-2xl font-bold tracking-tight text-white">PSEE React Frontend Foundation</h1>
        </div>
        <p className="text-slate-400 mb-6 text-sm leading-relaxed">
          TASK-0203 foundation is active. Built with Vite, React, TypeScript, Tailwind CSS, shadcn/ui primitives, Lucide React, and React Context (U-02).
        </p>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-amber-yellow" aria-hidden="true" /> Design Tokens
            </CardTitle>
            <CardDescription>Dark Graphite (#0D1117) + Amber Glow (#F59E0B / #FBBF24 / #FF8A24)</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-3 text-sm">
              <Boxes className="w-4 h-4 text-amber-orange" aria-hidden="true" />
              <span className="text-slate-300">
                {activeProjectId ? `Active project: ${activeProjectId}` : 'No active project selected'}
              </span>
            </div>
            <div className="text-xs text-slate-500 mt-2">Projects loaded: {projects.length}</div>
          </CardContent>
        </Card>
        <div className="flex justify-end gap-3 mt-6">
          <Button variant="outline" onClick={() => setActiveProjectId(null)}>Clear</Button>
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-amber-500/10 text-amber-glow border border-amber-500/20">
            Status: Active Foundation
          </span>
        </div>
      </div>
    </div>
  );
}

function App() {
  return (
    <React.StrictMode>
      <ProjectProvider>
        <TaskProvider>
          <FoundationPanel />
        </TaskProvider>
      </ProjectProvider>
    </React.StrictMode>
  );
}

ReactDOM.createRoot(document.getElementById('root')!).render(<App />);
