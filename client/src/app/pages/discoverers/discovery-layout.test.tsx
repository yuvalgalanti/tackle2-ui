import "@testing-library/jest-dom";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

import { AdminPaths } from "@app/Paths";
import {
  DiscoveryRulesLayoutProvider,
  DiscoveryRulesMasthead,
} from "@app/components/DiscoveryRulesLayout";

import { AddDiscoveryRuleModal } from "./AddDiscoveryRuleModal";
import { groupedRules } from "./BundleRuleSets";
import { DiscoveryLabelFields } from "./DiscoveryLabelFields";
import { RuleBundleWizard } from "./RuleBundleWizard";
import { RuleUploads, parseRuleFile } from "./RuleUploads";
import { ruleYaml, sets } from "./data";

import { Discoverers } from "./index";

jest.unmock("react-router-dom");

jest.mock("@app/auth", () => ({
  useHasSomeScopes: (scopes: string[]) =>
    scopes.includes("rulesets:get") || mockCanEdit,
}));

jest.mock("@app/queries/identities", () => ({
  useFetchIdentities: () => ({ identitiesByKind: { source: [] } }),
}));

let mockCanEdit = false;
afterEach(() => {
  mockCanEdit = false;
  window.sessionStorage.clear();
});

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
  expect(
    within(screen.getByRole("navigation"))
      .getAllByRole("button")
      .map((button) => button.textContent)
  ).toEqual([
    "discoverers.bundleDetails",
    "discoverers.ruleSetsTitle",
    "discoveryRules.reviewStep",
  ]);
  fireEvent.click(
    screen.getByRole("button", { name: "discoverers.ruleSetsTitle" })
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

it("accepts a manual rule name and description before selecting a file", () => {
  render(<RuleUploads used={[]} onClose={jest.fn()} onAdd={jest.fn()} />);
  const name = screen.getByRole("textbox", { name: "terms.name" });
  const description = screen.getByRole("textbox", {
    name: "discoveryRules.description",
  });
  fireEvent.change(name, { target: { value: "Team rules" } });
  fireEvent.change(description, {
    target: { value: "Detect team conventions" },
  });
  expect(name).toHaveValue("Team rules");
  expect(description).toHaveValue("Detect team conventions");
  expect(screen.getByRole("button", { name: "terms.add" })).toBeDisabled();
});

it("validates pasted YAML and adds the current editor contents", () => {
  const onAdd = jest.fn();
  render(<RuleUploads used={[]} onClose={jest.fn()} onAdd={onAdd} />);
  const editor = screen.getByRole("textbox", {
    name: "discoveryRules.ruleYaml",
  });
  const add = screen.getByRole("button", { name: "terms.add" });
  fireEvent.change(editor, { target: { value: "invalid: [" } });
  fireEvent.click(add);
  expect(onAdd).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Clear" }));
  expect(add).toBeDisabled();
  fireEvent.change(editor, { target: { value: ruleYaml(sets[0].rules[0]) } });
  fireEvent.click(add);
  expect(onAdd).toHaveBeenCalledWith([
    expect.objectContaining({ id: sets[0].rules[0].id }),
  ]);
});

it("uses the shared custom rules fields in the standalone modal", () => {
  const onSave = jest.fn();
  render(
    <AddDiscoveryRuleModal used={[]} onClose={jest.fn()} onSave={onSave} />
  );
  const repository = screen.getByRole("textbox", {
    name: "discoveryRules.sourceRepository",
  });
  fireEvent.change(repository, {
    target: { value: "https://example.org/discovery-rules" },
  });
  fireEvent.click(screen.getByRole("tab", { name: "discoverers.manualTab" }));
  expect(
    screen.getByRole("textbox", { name: "discoveryRules.ruleYaml" })
  ).toBeVisible();
  expect(
    screen.queryByText("discoverers.sourceRequired")
  ).not.toBeInTheDocument();
  fireEvent.click(
    screen.getByRole("tab", { name: "discoverers.repositoryTab" })
  );
  expect(repository).toHaveValue("https://example.org/discovery-rules");
  fireEvent.click(screen.getByRole("button", { name: "terms.add" }));
  expect(onSave).toHaveBeenCalledWith(
    [],
    expect.objectContaining({
      name: "discovery-rules",
      repository: "https://example.org/discovery-rules",
    })
  );
});

it("lets editors sync Git sets and remove rules while protecting seeded sets", () => {
  mockCanEdit = true;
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
  fireEvent.click(
    screen.getByRole("button", { name: "discoverers.technologyDiscovery" })
  );
  const seeded = screen.getByRole("row", { name: /^Java discovery / });
  expect(
    within(seeded).getByRole("button", { name: "Kebab toggle" })
  ).toBeDisabled();
  expect(
    screen.queryByRole("button", { name: "discoverers.editDirectRules" })
  ).not.toBeInTheDocument();
  const status = within(seeded).getByRole("switch", { name: "Java discovery" });
  expect(status).toBeChecked();
  fireEvent.click(status);
  expect(status).not.toBeChecked();
  expect(
    window.sessionStorage.getItem("discoverer-direct-config-v1")
  ).toContain('"disabledRuleSetIds":["java-discovery"]');
  const team = screen.getByRole("row", { name: /^Team discovery examples / });
  expect(within(team).getByRole("link", { name: "Git" })).toHaveAttribute(
    "href",
    "https://github.com/example-org/team-discovery-rules"
  );
  const repository = screen.getByRole("row", {
    name: /discoverers.gitRuleSet /,
  });
  fireEvent.click(
    within(repository).getByRole("button", { name: "Kebab toggle" })
  );
  fireEvent.click(screen.getByText("discoverers.sync"));
  expect(
    within(repository).getByText(new Date().toLocaleDateString())
  ).toBeInTheDocument();
  fireEvent.click(within(seeded).getByRole("link", { name: "Java discovery" }));
  const rule = screen.getByRole("row", { name: /^java-manifest / });
  fireEvent.click(within(rule).getByRole("button", { name: "Kebab toggle" }));
  fireEvent.click(screen.getByText("actions.delete"));
  fireEvent.click(
    within(screen.getByRole("dialog")).getByRole("button", {
      name: "actions.delete",
    })
  );
  expect(
    screen.queryByRole("row", { name: /^java-manifest / })
  ).not.toBeInTheDocument();
  expect(
    screen.getByRole("row", { name: /^java-source / })
  ).toBeInTheDocument();
});

it("accepts typed discovery labels by keyboard or menu selection", () => {
  const onLabels = jest.fn();
  render(
    <DiscoveryLabelFields
      groups={[]}
      options={["discovery=technology"]}
      labels={["discovery=technology"]}
      excluded={[]}
      onLabels={onLabels}
      onExcluded={jest.fn()}
    />
  );
  const picker = screen.getByRole("combobox", {
    name: "discoverers.additionalLabels",
  });
  fireEvent.change(picker, { target: { value: "  team=platform  " } });
  fireEvent.keyDown(picker, { key: "Enter" });
  expect(onLabels).toHaveBeenLastCalledWith([
    "discovery=technology",
    "team=platform",
  ]);
  expect(picker).toHaveValue("");
  fireEvent.change(picker, { target: { value: "team=payments" } });
  fireEvent.click(screen.getByRole("option", { name: /composed.add/ }));
  expect(onLabels).toHaveBeenLastCalledWith([
    "discovery=technology",
    "team=payments",
  ]);
  fireEvent.change(picker, { target: { value: "discovery=technology" } });
  expect(
    screen.queryByRole("option", { name: /composed.add/ })
  ).not.toBeInTheDocument();
});

it("creates a bundle from a custom source without a rule-set selection step", async () => {
  const onSave = jest.fn();
  render(
    <MemoryRouter
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <RuleBundleWizard
        catalog={[]}
        customRules={[]}
        supportedLabels={[]}
        existingNames={[]}
        onClose={jest.fn()}
        onSave={onSave}
      />
    </MemoryRouter>
  );
  const nav = within(screen.getByRole("navigation"));
  expect(
    nav.getAllByRole("button").map((button) => button.textContent)
  ).toEqual([
    "discoverers.bundleDetails",
    "discoverers.customRulesStep",
    "discoverers.labels",
    "discoveryRules.reviewStep",
  ]);
  fireEvent.change(
    screen.getByRole("textbox", { name: "discoverers.bundleName" }),
    { target: { value: "Example bundle" } }
  );
  const next = () =>
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
  next();
  fireEvent.change(
    screen.getByRole("textbox", { name: "discoveryRules.sourceRepository" }),
    { target: { value: "https://example.org/discovery-rules" } }
  );
  next();
  expect(
    screen.getByRole("combobox", { name: "discoverers.additionalLabels" })
  ).toBeVisible();
  next();
  fireEvent.click(
    screen.getByRole("button", { name: "discoverers.createBundle" })
  );
  await waitFor(() =>
    expect(onSave.mock.calls[0]?.[0]).toEqual(
      expect.objectContaining({
        name: "Example bundle",
        setIds: [],
        customRuleRepository: "https://example.org/discovery-rules",
      })
    )
  );
});

it("omits the seeded Java sets in the Team discovery examples editor", () => {
  mockCanEdit = true;
  render(
    <MemoryRouter
      initialEntries={[
        `${AdminPaths.technologyDiscovery}/bundles/team-examples`,
      ]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <DiscoveryRulesLayoutProvider>
        <Routes>
          <Route path={AdminPaths.discoveryBundle} element={<Discoverers />} />
        </Routes>
      </DiscoveryRulesLayoutProvider>
    </MemoryRouter>
  );
  fireEvent.click(
    screen.getByRole("button", { name: "discoverers.editBundle" })
  );
  const wizard = within(screen.getByRole("dialog"));
  fireEvent.click(
    wizard.getByRole("button", { name: "discoverers.ruleSetsTitle" })
  );
  expect(
    wizard.getByRole("columnheader", { name: "discoverers.source" })
  ).toBeInTheDocument();
  expect(
    wizard.queryByRole("checkbox", { name: "Java discovery" })
  ).not.toBeInTheDocument();
  expect(
    wizard.queryByRole("checkbox", { name: "Java web discovery" })
  ).not.toBeInTheDocument();
  expect(
    wizard.getByRole("checkbox", { name: "Team discovery examples" })
  ).toBeChecked();
});

it.each([
  ["java-default", false],
  ["team-examples", true],
])(
  "shows the mock custom sets only in their destination bundle (%s)",
  (id, showsCustomSets) => {
    mockCanEdit = true;
    render(
      <MemoryRouter
        initialEntries={[`${AdminPaths.technologyDiscovery}/bundles/${id}`]}
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <DiscoveryRulesLayoutProvider>
          <Routes>
            <Route
              path={AdminPaths.discoveryBundle}
              element={<Discoverers />}
            />
          </Routes>
        </DiscoveryRulesLayoutProvider>
      </MemoryRouter>
    );
    const table = within(
      screen.getByRole("grid", { name: "discoverers.ruleSetsTitle" })
    );
    expect(
      table.queryAllByRole("link", {
        name: /discoverers\.(uploadedRuleSet|gitRuleSet)/,
      })
    ).toHaveLength(showsCustomSets ? 2 : 0);
    expect(
      table.queryAllByRole("columnheader", { name: "discoverers.lastSync" })
    ).toHaveLength(showsCustomSets ? 1 : 0);
    expect(
      table.queryAllByRole("button", { name: "Kebab toggle" })
    ).toHaveLength(showsCustomSets ? 3 : 0);
  }
);
