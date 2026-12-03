import * as React from "react";
import { BrowserRouter, HashRouter } from "react-router-dom";

import { AppRoutes } from "./Routes";
import { NotificationsProvider } from "./components/NotificationsContext";
import { TaskManagerProvider } from "./components/task-manager/TaskManagerContext";
import { ENV } from "./env";
import { DefaultLayout } from "./layout";

import "./app.css";

const Router = ENV.MOCK === "pages" ? HashRouter : BrowserRouter;

const App: React.FC = () => {
  return (
    <Router>
      <NotificationsProvider>
        <TaskManagerProvider>
          <DefaultLayout>
            <AppRoutes />
          </DefaultLayout>
        </TaskManagerProvider>
      </NotificationsProvider>
    </Router>
  );
};

export default App;
