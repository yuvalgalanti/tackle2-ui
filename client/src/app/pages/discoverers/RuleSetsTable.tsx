import { useTranslation } from "react-i18next";
import { Button, Label, LabelGroup, Switch } from "@patternfly/react-core";
import { ExternalLinkAltIcon } from "@patternfly/react-icons";
import {
  ActionsColumn,
  Table,
  Tbody,
  Td,
  Th,
  Thead,
  Tr,
} from "@patternfly/react-table";

import { CustomRule, Rule, seededCustomRules, sets } from "./data";

export const customRuleSetId = (rule: CustomRule) =>
  rule.repository
    ? repositoryId(rule.repository, rule.branch)
    : rule.fileName
      ? "file:" + rule.fileName
      : "upload:" + (rule.owner ?? "Yuval Galanti");
export const repositoryId = (url: string, branch?: string, path?: string) =>
  JSON.stringify(["repository", url, branch || "main", path || ""]);
const seededSyncDates = new Map(
  seededCustomRules
    .filter((rule) => rule.lastSyncedAt)
    .map((rule) => [customRuleSetId(rule), rule.lastSyncedAt])
);

export type SetGroup = {
  id: string;
  name: string;
  description: string;
  labels: string[];
  rules: Rule[];
  owner: string;
  repository?: string;
  lastSyncedAt?: string;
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
      custom: set.source === "Custom",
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
        lastSyncedAt: rule.lastSyncedAt,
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
export const isGitRuleSet = (group: SetGroup) =>
  !!group.repository && group.repositoryFields?.repositoryType !== "Subversion";

export function RuleSetsTable({
  groups,
  management,
}: {
  groups: SetGroup[];
  management?: {
    lastSync?: Record<string, string>;
    isEnabled?: (group: SetGroup) => boolean;
    onToggle?: (group: SetGroup, enabled: boolean) => void;
    onSync?: (group: SetGroup) => void;
    onDelete?: (group: SetGroup) => void;
  };
}) {
  const { t } = useTranslation();
  return (
    <Table aria-label={t("discoverers.ruleSetsTitle")} variant="compact">
      <Thead>
        <Tr>
          <Th>{t("terms.name")}</Th>
          <Th>{t("discoverers.description")}</Th>
          <Th>{t("discoverers.rulesTitle")}</Th>
          <Th>{t("discoverers.source")}</Th>
          {management?.lastSync && <Th>{t("discoverers.lastSync")}</Th>}
          {management?.isEnabled && <Th>{t("discoverers.status")}</Th>}
          {management?.onDelete && (
            <Th screenReaderText={t("actions.rowActions")} />
          )}
        </Tr>
      </Thead>
      <Tbody>
        {groups.map((g, i) => {
          const syncedAt =
            management?.lastSync?.[g.id] ??
            g.lastSyncedAt ??
            seededSyncDates.get(g.id);
          const enabled = management?.isEnabled?.(g);
          return (
            <Tr key={g.id}>
              <Td>{g.name}</Td>
              <Td>{g.description}</Td>
              <Td>{g.reference && !g.rules.length ? "—" : g.rules.length}</Td>
              <Td>
                {g.repository && /^https?:\/\//i.test(g.repository) ? (
                  <Button
                    component="a"
                    variant="link"
                    isInline
                    href={g.repository}
                    target="_blank"
                    rel="noreferrer"
                    icon={<ExternalLinkAltIcon aria-hidden="true" />}
                    iconPosition="right"
                  >
                    {isGitRuleSet(g)
                      ? g.repository
                          .replace(/^https?:\/\/(?:[^/?#]*@)?/i, "")
                          .split(/[?#]/)[0]
                      : "Subversion"}
                  </Button>
                ) : (
                  g.owner
                )}
              </Td>
              {management?.lastSync && (
                <Td>
                  {isGitRuleSet(g) && syncedAt
                    ? new Date(syncedAt).toLocaleDateString()
                    : "—"}
                </Td>
              )}
              {management?.isEnabled && (
                <Td>
                  <Switch
                    hasCheckIcon
                    aria-label={g.name}
                    isChecked={enabled}
                    label={t(
                      enabled ? "discoverers.enabled" : "discoverers.disabled"
                    )}
                    isDisabled={!management.onToggle}
                    onChange={(_, enabled) => management.onToggle?.(g, enabled)}
                  />
                </Td>
              )}
              {management?.onDelete && (
                <Td isActionCell>
                  <ActionsColumn
                    isDisabled={!g.custom}
                    items={[
                      {
                        title: t("discoverers.sync"),
                        onClick: () => management.onSync?.(g),
                      },
                      {
                        title: t("actions.delete"),
                        onClick: () => management.onDelete?.(g),
                        isDanger: true,
                      },
                    ]}
                  />
                </Td>
              )}
            </Tr>
          );
        })}
      </Tbody>
    </Table>
  );
}
