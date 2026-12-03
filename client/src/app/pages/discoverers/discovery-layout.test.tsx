import "@testing-library/jest-dom";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import { AdminPaths } from "@app/Paths";
import {
  DiscoveryRulesLayoutProvider,
  DiscoveryRulesMasthead,
} from "@app/components/DiscoveryRulesLayout";

import { Discoverers } from "./index";

jest.unmock("react-router-dom");

jest.mock("@app/auth", () => ({
  useHasSomeScopes: (scopes: string[]) => scopes.includes("rulesets:get"),
}));

afterEach(() => window.sessionStorage.clear());

it("lets discovery readers switch layouts and inspect rules without editing", () => {
  render(
    <MemoryRouter
      initialEntries={[AdminPaths.discoverers]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <DiscoveryRulesLayoutProvider>
        <DiscoveryRulesMasthead>{null}</DiscoveryRulesMasthead>
        <Discoverers />
      </DiscoveryRulesLayoutProvider>
    </MemoryRouter>
  );

  fireEvent.click(
    screen.getByRole("button", { name: "discoverers.directRules" })
  );
  expect(
    screen.getByRole("switch", { name: "discoverers.technologyDiscovery" })
  ).toBeDisabled();
  fireEvent.click(
    screen.getByRole("button", { name: "discoverers.technologyDiscovery" })
  );

  expect(screen.getByText("Team discovery examples")).toBeInTheDocument();
  for (const action of ["editDirectRules", "addCustomRule", "editLabels"]) {
    expect(
      screen.queryByRole("button", { name: `discoverers.${action}` })
    ).not.toBeInTheDocument();
  }
});
