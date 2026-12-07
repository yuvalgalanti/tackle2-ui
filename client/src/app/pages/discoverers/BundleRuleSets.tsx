import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router-dom";
import { Button, Checkbox, Label, LabelGroup } from "@patternfly/react-core";
import { Table, Tbody, Td, Th, Thead, Tr } from "@patternfly/react-table";

import { CustomRule, Rule, sets } from "./data";

export const customRuleSetId = (rule: CustomRule) =>
  rule.repository
    ? repositoryId(rule.repository, rule.branch)
    : rule.fileName
      ? "file:" + rule.fileName
      : "upload:" + (rule.owner ?? "Yuval Galanti");
export const repositoryId = (url: string, branch?: string, path?: string) =>
  JSON.stringify(["repository", url, branch || "main", path || ""]);
export type SetGroup = {
  id: string;
  name: string;
  description: string;
  labels: string[];
  rules: Rule[];
  owner: string;
  repository?: string;
  custom: boolean;
  reference?: boolean;
  repositoryFields?: {
    repositoryType?: string;
    rootPath?: string;
    credential?: string;
    customRuleBranch: string;
  };
};
export function groupedRules(
  rules: Rule[],
  custom: CustomRule[],
  t: (key: string) => string
): SetGroup[] {
  const groups: SetGroup[] = sets
    .map((set) => ({
      ...set,
      rules: set.rules.filter((rule) => rules.some((r) => r.id === rule.id)),
      owner: "Red Hat",
      custom: false,
    }))
    .filter((group) => group.rules.length);
  for (const rule of custom) {
    const id = customRuleSetId(rule);
    let group = groups.find((g) => g.id === id);
    if (!group) {
      group = {
        id,
        name:
          rule.sourceName ||
          rule.fileName ||
          t(
            rule.repository
              ? "discoverers.gitRuleSet"
              : "discoverers.uploadedRuleSet"
          ),
        description:
          rule.sourceDescription ||
          (rule.repository
            ? rule.source + " · " + (rule.branch || "main")
            : t("discoverers.uploadSource")),
        labels: [],
        rules: [],
        owner: rule.owner || "Yuval Galanti",
        repository: rule.repository,
        custom: true,
      };
      groups.push(group);
    }
    group.rules.push(rule);
  }
  return groups;
}
export const MetadataLabels = ({ labels }: { labels: string[] }) =>
  labels.length ? (
    <LabelGroup>
      {labels.map((label) => (
        <Label key={label}>{label}</Label>
      ))}
    </LabelGroup>
  ) : (
    <>—</>
  );
export function BundleRuleSets({
  groups,
  selection,
}: {
  groups: SetGroup[];
  selection?: {
    checked: (g: SetGroup) => boolean | null;
    toggle: (g: SetGroup, checked: boolean) => void;
  };
}) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  return (
    <Table aria-label={t("discoverers.ruleSetsTitle")} variant="compact">
      <Thead>
        <Tr>
          {selection && <Th screenReaderText={t("terms.select")} />}
          {["setName", "description", "labels", "rulesTitle", "owner"].map(
            (k) => (
              <Th key={k}>{t("discoverers." + k)}</Th>
            )
          )}
        </Tr>
      </Thead>
      <Tbody>
        {groups.map((g, i) => (
          <Tr key={g.id}>
            {selection && (
              <Td>
                <Checkbox
                  id={"select-discovery-set-" + i}
                  aria-label={g.name}
                  isChecked={selection.checked(g)}
                  onChange={(_, checked) => selection.toggle(g, checked)}
                />
              </Td>
            )}
            <Td>
              {selection ? (
                g.name
              ) : (
                <Link
                  to={{
                    pathname,
                    search: new URLSearchParams({ ruleSet: g.id }).toString(),
                  }}
                >
                  {g.name}
                </Link>
              )}
            </Td>
            <Td>{g.description}</Td>
            <Td>
              <MetadataLabels labels={g.labels} />
            </Td>
            <Td>{g.reference && !g.rules.length ? "—" : g.rules.length}</Td>
            <Td>
              {g.repository && /^https?:\/\//i.test(g.repository) ? (
                <a href={g.repository} target="_blank" rel="noreferrer">
                  {g.repository} ↗
                </a>
              ) : (
                g.owner
              )}
            </Td>
          </Tr>
        ))}
      </Tbody>
    </Table>
  );
}
export function RulesTable({
  group,
  onSelect,
}: {
  group: SetGroup;
  onSelect: (rule: Rule) => void;
}) {
  const { t } = useTranslation();
  return (
    <Table aria-label={group.name} variant="compact">
      <Thead>
        <Tr>
          {["ruleId", "description", "labels", "outcome"].map((k) => (
            <Th key={k}>{t("discoverers." + k)}</Th>
          ))}
        </Tr>
      </Thead>
      <Tbody>
        {group.rules.map((r) => (
          <Tr key={r.id}>
            <Td>
              <Button isInline variant="link" onClick={() => onSelect(r)}>
                {r.id}
              </Button>
            </Td>
            <Td>{r.description}</Td>
            <Td>
              <MetadataLabels labels={r.labels} />
            </Td>
            <Td>
              {r.outcomeType} · {r.outcome}
            </Td>
          </Tr>
        ))}
      </Tbody>
    </Table>
  );
}
