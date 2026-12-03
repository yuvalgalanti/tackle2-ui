import "@patternfly/react-core/dist/styles/base.css";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { createRoot } from "react-dom/client";

import App from "@app/App";
import { AuthProvider } from "@app/auth";
import { ENV } from "@app/env";

import "@app/dayjs";
import "@app/i18n";
import "@app/yup";
import "@app/code-editor";
import "@app/axios-auth";

const queryClient = new QueryClient();

const renderApp = () => {
  const container = document.getElementById("root");
  const root = createRoot(container!);
  root.render(
    <AuthProvider>
      <QueryClientProvider client={queryClient}>
        <App />
        <ReactQueryDevtools initialIsOpen={false} />
      </QueryClientProvider>
    </AuthProvider>
  );
};

if (ENV.MOCK === "pages") {
  if (!window.location.hash || window.location.hash === "#/") {
    window.history.replaceState(null, "", "#/discoverers");
  }
  import("./mocks/pages")
    .then(async ({ startPagesMocks }) => {
      await startPagesMocks();
      renderApp();
    })
    .catch((error) => {
      console.error(error);
      document.getElementById("root")!.textContent =
        "The prototype could not load its sample data. Refresh to try again.";
    });
} else if (process.env.NODE_ENV === "development") {
  import("./mocks/browser").then((browserMocks) => {
    if (browserMocks.config.enabled) {
      browserMocks.worker.start();
    }
    renderApp();
  });
} else {
  renderApp();
}
