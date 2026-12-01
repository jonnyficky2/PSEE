import React from 'react';
import ReactDOM from 'react-dom/client';
import { ProjectProvider } from './context/ProjectContext';
import { TaskProvider } from './context/TaskContext';
import { DashboardShell } from "./components/layout/DashboardShell";
import { ProjectOverview } from "./components/workspace/ProjectOverview";
import './styles.css';

function App() {
  return (
    <React.StrictMode>
      <ProjectProvider>
        <TaskProvider>
          <DashboardShell>
            <ProjectOverview />
          </DashboardShell>
        </TaskProvider>
      </ProjectProvider>
    </React.StrictMode>
  );
}

ReactDOM.createRoot(document.getElementById('root')!).render(<App />);