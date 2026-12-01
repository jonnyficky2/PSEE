import * as React from 'react';
import { FolderKanban, Globe, Lock, AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from '../ui/Button';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { Spinner } from '../ui/Spinner';
import { useProjects } from '../../context/ProjectContext';

export function ProjectListView() {
  const { projects, activeProjectId, setActiveProjectId, loadProjects, isLoading, error } = useProjects();

  return (
    <div className="max-w-6xl w-full mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <FolderKanban className="w-5 h-5 text-amber-glow" /> Project Workspace
          </h2>
          <p className="text-slate-400 text-sm mt-1">Manage and monitor all your registered development projects.</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => loadProjects()} disabled={isLoading}>
          <RefreshCw className={cn("w-4 h-4 mr-2", isLoading && "animate-spin")} />
          Refresh Projects
        </Button>
      </div>

      {error && (
        <div className="mb-6 p-4 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4" />
            <span>{error}</span>
          </div>
          <Button variant="outline" size="sm" onClick={() => loadProjects()}>Retry</Button>
        </div>
      )}

      {isLoading && projects.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-slate-400 gap-4">
          <Spinner />
          <span>Fetching projects from registry...</span>
        </div>
      ) : projects.length === 0 ? (
        <Card className="border-dashed border-2">
          <CardContent className="flex flex-col items-center justify-center py-20 text-slate-500">
            <FolderKanban className="w-12 h-12 mb-4 opacity-20" />
            <p>No projects registered yet.</p>
            <p className="text-xs mt-1">Register a project using the CLI to see it here.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {projects.map((p) => (
            <Card 
              key={p.id} 
              className={cn(
                "transition-all cursor-pointer hover:border-amber-glow/50",
                activeProjectId === p.id && "border-amber-glow shadow-[0_0_15px_rgba(245,158,11,0.1)]"
              )}
              onClick={() => setActiveProjectId(p.id)}
            >
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between mb-1">
                  <Badge variant={p.status === 'ACTIVE' ? 'success' : 'warning'}>
                    {p.status}
                  </Badge>
                  {p.status === 'ACTIVE' ? <Globe className="w-4 h-4 text-emerald-500" /> : <Lock className="w-4 h-4 text-amber-500" />}
                </div>
                <CardTitle className="text-base truncate">{p.name}</CardTitle>
                <CardDescription className="text-xs font-mono truncate">{p.id}</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-xs text-slate-500 flex flex-col gap-1">
                  <div className="flex justify-between">
                    <span>Visibility:</span>
                    <span className="text-slate-300">Local Only</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Trust Level:</span>
                    <span className="text-slate-300">Isolated</span>
                  </div>
                </div>
                <div className="mt-4 pt-4 border-t border-border flex justify-end">
                  <Button 
                    size="sm" 
                    variant={activeProjectId === p.id ? 'primary' : 'secondary'}
                    className="w-full text-xs"
                  >
                    {activeProjectId === p.id ? 'Active Workspace' : 'Select Workspace'}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

// Helper for cn (copying if not imported correctly)
function cn(...classes: any[]) {
  return classes.filter(Boolean).join(' ');
}