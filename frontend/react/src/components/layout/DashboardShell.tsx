import * as React from "react";
import { Sidebar } from "./Sidebar";
import { Header } from "./Header";
import { ProjectOverview } from "../workspace/ProjectOverview";
import { ProjectListView } from "../workspace/ProjectListView";

export type DashboardTab = 'overview' | 'projects' | 'tasks';

export function DashboardShell() {
  const [activeTab, setActiveTab] = React.useState<DashboardTab>('overview');

  const renderContent = () => {
    switch (activeTab) {
      case 'overview':
        return <ProjectOverview />;
      case 'projects':
        return <ProjectListView />;
      case 'tasks':
        return <div className="p-6 text-slate-400">Task Inspector (Coming Soon in Phase 3)</div>;
      default:
        return <ProjectOverview />;
    }
  };

  return (
    <div className="min-h-screen bg-background text-slate-100 flex flex-col">
      <Header />
      <div className="flex flex-1 overflow-hidden">
        <Sidebar activeTab={activeTab} onTabChange={setActiveTab} />
        <main className="flex-1 p-6 overflow-y-auto">
          {renderContent()}
        </main>
      </div>
    </div>
  );
}