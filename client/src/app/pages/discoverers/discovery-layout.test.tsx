import "@testing-library/jest-dom";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import { AdminPaths } from "@app/Paths";

import { AddDiscoveryRuleModal } from "./AddDiscoveryRuleModal";
import { DiscoveryLabelFields } from "./DiscoveryLabelFields";
import { parseRuleFile } from "./RuleUploads";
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

it("shows Direct Rules by default without exposing editing to readers", () => {
  render(
    <MemoryRouter
      initialEntries={[AdminPaths.discoverers]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <Discoverers />
    </MemoryRouter>
  );

  expect(
    screen.getByRole("switch", { name: "discoverers.technologyDiscovery" })
  ).toBeDisabled();
  fireEvent.click(
    screen.getByRole("button", { name: "discoverers.technologyDiscovery" })
  );

  expect(screen.getByText("Team discovery examples")).toBeInTheDocument();
  for (const action of ["addCustomRule", "editLabels"]) {
    expect(
      screen.queryByRole("button", { name: `discoverers.${action}` })
    ).not.toBeInTheDocument();
  }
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
  render(
    <AddDiscoveryRuleModal used={[]} onClose={jest.fn()} onSave={jest.fn()} />
  );
  fireEvent.click(screen.getByRole("tab", { name: "discoverers.manualTab" }));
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
  render(
    <AddDiscoveryRuleModal used={[]} onClose={jest.fn()} onSave={onAdd} />
  );
  fireEvent.click(screen.getByRole("tab", { name: "discoverers.manualTab" }));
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

it("lets editors sync and remove custom sets while protecting seeded sets", () => {
  mockCanEdit = true;
  render(
    <MemoryRouter
      initialEntries={[AdminPaths.discoverers]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <Discoverers />
    </MemoryRouter>
  );
  fireEvent.click(
    screen.getByRole("button", { name: "discoverers.technologyDiscovery" })
  );
  const seeded = screen.getByRole("row", { name: /^Java discovery / });
  expect(
    within(seeded).getByRole("button", { name: "Kebab toggle" })
  ).toBeDisabled();
  const status = within(seeded).getByRole("switch", { name: "Java discovery" });
  expect(status).toBeChecked();
  fireEvent.click(status);
  expect(status).not.toBeChecked();
  expect(
    window.sessionStorage.getItem("discoverer-direct-config-v1")
  ).toContain('"disabledRuleSetIds":["java-discovery"]');
  const team = screen.getByRole("row", { name: /^Team discovery examples / });
  expect(
    within(team).getByRole("link", {
      name: "github.com/example-org/team-discovery-rules",
    })
  ).toHaveAttribute(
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
  expect(within(seeded).getByText("Java discovery")).toBeVisible();
  expect(within(seeded).queryByRole("link")).not.toBeInTheDocument();
  expect(
    screen.queryByRole("columnheader", { name: "discoverers.labels" })
  ).not.toBeInTheDocument();
  fireEvent.click(
    within(repository).getByRole("button", { name: "Kebab toggle" })
  );
  fireEvent.click(screen.getByText("actions.delete"));
  fireEvent.click(
    within(screen.getByRole("dialog")).getByRole("button", {
      name: "actions.delete",
    })
  );
  expect(repository).not.toBeInTheDocument();
  expect(seeded).toBeInTheDocument();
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
