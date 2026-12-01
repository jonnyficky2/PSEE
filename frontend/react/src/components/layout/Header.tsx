import * as React from "react";
import { Zap, ShieldCheck } from "lucide-react";
import { useProjects } from "../../context/ProjectContext";

export function Header() {
  const { activeProjectId, projects } = useProjects();
  const activeProject = projects.find((p) => p.id === activeProjectId);

  return (
    <header className="h-16 bg-surface border-b border-border px-6 flex items-center justify-between">
      <div className="flex items-center gap-3">
        <div className="p-2 rounded-lg bg-amber-glow/10 border border-amber-glow/20">
          <Zap className="w-5 h-5 text-amber-glow" />
        </div>
        <div>
          <h1 className="text-sm font-bold text-white tracking-wide">PSEE DASHBOARD</h1>
          <p className="text-xs text-slate-400">Personal System Execution Environment</p>
        </div>
      </div>

      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-background border border-border text-xs text-slate-300">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span>Active Project: {activeProject ? activeProject.name : 'None Selected'}</span>
        </div>
        <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-glow/10 border border-amber-glow/20 text-xs text-amber-glow">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Control Plane Secured</span>
        </div>
      </div>
    </header>
  );
}