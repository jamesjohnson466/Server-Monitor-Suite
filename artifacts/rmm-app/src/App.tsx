import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import { Route, Switch, Router as WouterRouter } from 'wouter';
import { Layout } from '@/components/layout';

// Pages
import Dashboard from '@/pages/dashboard';
import MonitorsList from '@/pages/monitors-list';
import MonitorNew from '@/pages/monitor-new';
import MonitorDetail from '@/pages/monitor-detail';
import MonitorEdit from '@/pages/monitor-edit';
import IncidentsList from '@/pages/incidents-list';
import AlertContacts from '@/pages/alert-contacts';
import Settings from '@/pages/settings';

const queryClient = new QueryClient();

function Router() {
  return (
    <Layout>
      <Switch>
        <Route path="/" component={Dashboard} />
        <Route path="/monitors" component={MonitorsList} />
        <Route path="/monitors/new" component={MonitorNew} />
        <Route path="/monitors/:id/edit" component={MonitorEdit} />
        <Route path="/monitors/:id" component={MonitorDetail} />
        <Route path="/incidents" component={IncidentsList} />
        <Route path="/alert-contacts" component={AlertContacts} />
        <Route path="/settings" component={Settings} />
        <Route component={NotFound} />
      </Switch>
    </Layout>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
