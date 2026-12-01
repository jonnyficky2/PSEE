import * as React from "react";
import { cn } from "../../lib/utils";
import { LayoutDashboard, FolderKanban, ListChecks, Settings } from "lucide-react";
import { DashboardTab } from "./DashboardShell";

interface SidebarProps {
  activeTab: DashboardTab;
  onTabChange: (tab: DashboardTab) => void;
}

export function Sidebar({ activeTab, onTabChange }: SidebarProps) {
  const menuItems = [
    { id: 'overview' as const, label: 'Overview', icon: LayoutDashboard },
    { id: 'projects' as const, label: 'Projects', icon: FolderKanban },
    { id: 'tasks' as const, label: 'Task Status', icon: ListChecks },
  ];

  return (
    <aside className="w-64 bg-surface border-r border-border p-4 flex flex-col">
      <div className="space-y-1">
        {menuItems.map((item) => (
          <button
            key={item.id}
            onClick={() => onTabChange(item.id)}
            className={cn(
              "w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors",
              activeTab === item.id
                ? "bg-amber-glow/10 text-amber-glow"
                : "text-slate-400 hover:bg-background hover:text-white"
            )}
          >
            <item.icon className="w-4 h-4" />
            {item.label}
          </button>
        ))}
      </div>
      <div className="mt-auto">
        <button className="w-full flex items-center gap-3 px-3 py-2 text-slate-400 hover:text-white text-sm">
          <Settings className="w-4 h-4" />
          Settings
        </button>
      </div>
    </aside>
  );
}