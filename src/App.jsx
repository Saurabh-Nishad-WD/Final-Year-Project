import { useEffect, useState } from 'react';
import { Menu } from 'lucide-react';
import { SocProvider, useSoc } from './context/SocContext';
import Sidebar from './components/Sidebar';
import Topbar from './components/Topbar';
import AlertDrawer from './components/AlertDrawer';
import CopilotDrawer from './components/CopilotDrawer';
import CommandPalette from './components/CommandPalette';
import SimulateModal from './components/SimulateModal';
import ToastContainer from './components/ToastContainer';
import DashboardView from './components/views/DashboardView';
import AlertsView from './components/views/AlertsView';
import IncidentsView from './components/views/IncidentsView';
import ThreatIntelView from './components/views/ThreatIntelView';
import AgentsView from './components/views/AgentsView';
import AssistantView from './components/views/AssistantView';
import ReportsView from './components/views/ReportsView';
import SettingsView from './components/views/SettingsView';
import './App.css';

function AppShell() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { activeView } = useSoc();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [activeView]);

  const renderView = () => {
    switch (activeView) {
      case 'alerts':
        return <AlertsView />;
      case 'incidents':
        return <IncidentsView />;
      case 'intel':
        return <ThreatIntelView />;
      case 'agents':
        return <AgentsView />;
      case 'assistant':
        return <AssistantView />;
      case 'reports':
        return <ReportsView />;
      case 'settings':
        return <SettingsView />;
      default:
        return <DashboardView />;
    }
  };

  return (
    <div className="app">
      {sidebarOpen && (
        <div
          className="overlay"
          onClick={() => setSidebarOpen(false)}
        ></div>
      )}

      <Sidebar
        sidebarOpen={sidebarOpen}
        setSidebarOpen={setSidebarOpen}
      />

      <main className="main">
        <Topbar />

        <button
          type="button"
          className="mobile-menu no-print"
          aria-label="Open menu"
          onClick={() => setSidebarOpen(true)}
        >
          <Menu size={21} />
        </button>

        <div className="workspace">{renderView()}</div>
      </main>

      <AlertDrawer />
      <CopilotDrawer />
      <CommandPalette />
      <SimulateModal />
      <ToastContainer />
    </div>
  );
}

function App() {
  return (
    <SocProvider>
      <AppShell />
    </SocProvider>
  );
}

export default App;
