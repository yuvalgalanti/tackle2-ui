import "@testing-library/jest-dom";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import { AdminPaths } from "@app/Paths";
import {
  DiscoveryRulesLayoutProvider,
  DiscoveryRulesMasthead,
} from "@app/components/DiscoveryRulesLayout";

import { groupedRules } from "./BundleRuleSets";
import { RuleBundleWizard } from "./RuleBundleWizard";
import { parseRuleFile } from "./RuleUploads";
import { ruleYaml, sets } from "./data";

import { Discoverers } from "./index";

jest.unmock("react-router-dom");

jest.mock("@app/auth", () => ({
  useHasSomeScopes: (scopes: string[]) => scopes.includes("rulesets:get"),
}));

jest.mock("@app/queries/identities", () => ({
  useFetchIdentities: () => ({ identitiesByKind: { source: [] } }),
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

it("keeps a previously saved subset of rules until its set checkbox changes", async () => {
  const onSave = jest.fn();
  const groups = groupedRules(sets[0].rules, [], (key) => key);
  render(
    <MemoryRouter
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <RuleBundleWizard
        direct
        catalog={groups}
        customRules={[]}
        existingNames={[]}
        supportedLabels={["discovery=language"]}
        onClose={jest.fn()}
        onSave={onSave}
        initialBundle={{
          name: "Technology discovery",
          description: "",
          setIds: [sets[0].id],
          ruleIds: ["java-manifest"],
          customRuleIds: [],
          labels: ["discovery=language"],
          customRulesSource: "manual",
          customRuleYaml: "",
          customRuleRepository: "",
          customRuleBranch: "",
          additionalTargetLabels: "",
          additionalSourceLabels: "",
          excludedRuleLabels: "",
        }}
      />
    </MemoryRouter>
  );
  const check = screen.getByRole("checkbox", { name: "Java discovery" });
  expect(check).toBePartiallyChecked();
  fireEvent.click(
    screen.getByRole("button", { name: "discoveryRules.reviewStep" })
  );
  fireEvent.click(screen.getByRole("button", { name: "actions.save" }));
  await waitFor(() =>
    expect(onSave.mock.calls[0]?.[0].ruleIds).toEqual(["java-manifest"])
  );
  fireEvent.click(
    screen.getByRole("button", { name: "discoverers.ruleSetsTitle" })
  );
  fireEvent.click(screen.getByRole("checkbox", { name: "Java discovery" }));
  expect(
    screen.getByRole("checkbox", { name: "Java discovery" })
  ).toBeChecked();
});

it("reads every definition from a multi-rule discovery YAML file and rejects invalid files", () => {
  const sample = sets[0].rules.slice(0, 2).map(ruleYaml).join("---\n");
  const rules = parseRuleFile("sample.yaml", sample);
  expect(rules.map((rule) => rule.id)).toEqual([
    "java-manifest",
    "java-source",
  ]);
  expect(rules[0].labels).toContain("konveyor.io/include=always");
  expect(ruleYaml(rules[0])).toEqual(ruleYaml(sets[0].rules[0]));
  expect(() => parseRuleFile("sample.txt", sample)).toThrow();
  expect(() => parseRuleFile("invalid.yml", "rules: [")).toThrow();
  expect(() =>
    parseRuleFile("invalid.yml", "description: incomplete")
  ).toThrow();
});
