import * as React from 'react';
import { Layers, Boxes, Zap } from 'lucide-react';
import { Button } from '../ui/Button';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { Spinner } from '../ui/Spinner';
import { useProjects } from '../../context/ProjectContext';
import { useTasks } from '../../context/TaskContext';

export function ProjectOverview() {
  const { projects, activeProjectId, setActiveProjectId, loadProjects, isLoading, error } = useProjects();
  const { loadTasks } = useTasks();

  React.useEffect(() => {
    loadProjects().then(() => loadTasks());
  }, [loadProjects, loadTasks]);

  return (
    <div className="max-w-4xl w-full mx-auto">
      <div className="mb-8">
        <h2 className="text-xl font-bold text-white flex items-center gap-2">
          <Zap className="w-5 h-5 text-amber-glow" /> Project Overview
        </h2>
        <p className="text-slate-400 text-sm mt-1">Manage your development environments and workspaces.</p>
      </div>

      {error && (
        <div className="mb-6 p-4 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm flex items-center justify-between">
          <span>Failed to load projects: {error}</span>
          <Button variant="outline" size="sm" onClick={() => loadProjects()}>Retry</Button>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-amber-yellow" /> Active Projects
          </CardTitle>
          <CardDescription>Listing registered development workspaces.</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center gap-3 py-4 text-slate-400">
              <Spinner /> Loading projects...
            </div>
          ) : projects.length === 0 ? (
            <div className="py-4 text-slate-500 text-sm">No projects found.</div>
          ) : (
            <div>
              <div className="flex items-center gap-3 text-sm mb-4">
                <Boxes className="w-4 h-4 text-amber-orange" />
                <span className="text-slate-300">
                  {activeProjectId ? `Active project: ${activeProjectId}` : 'No project selected'}
                </span>
              </div>
              <div className="space-y-2">
                {projects.map((p) => (
                  <div key={p.id} className="flex items-center justify-between p-3 rounded bg-background border border-border">
                    <span className="text-sm font-medium text-white">{p.name}</span>
                    <div className="flex items-center gap-2">
                      <Badge variant={p.status === 'ACTIVE' ? 'success' : 'warning'}>{p.status}</Badge>
                      <Button size="sm" variant={activeProjectId === p.id ? 'primary' : 'secondary'} onClick={() => setActiveProjectId(p.id)}>
                        {activeProjectId === p.id ? 'Active' : 'Select'}
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}