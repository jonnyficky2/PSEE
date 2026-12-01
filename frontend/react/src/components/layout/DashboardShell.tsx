import * as React from "react";
import { Sidebar } from "./Sidebar";
import { Header } from "./Header";

export type DashboardTab = 'overview' | 'projects' | 'tasks';

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const [activeTab, setActiveTab] = React.useState<DashboardTab>('overview');

  return (
    <div className="min-h-screen bg-background text-slate-100 flex flex-col">
      <Header />
      <div className="flex flex-1 overflow-hidden">
        <Sidebar activeTab={activeTab} onTabChange={setActiveTab} />
        <main className="flex-1 p-6 overflow-y-auto">
          {children}
        </main>
      </div>
    </div>
  );
}