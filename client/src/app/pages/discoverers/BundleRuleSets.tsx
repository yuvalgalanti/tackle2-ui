import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@patternfly/react-core";
import { Table, Tbody, Td, Th, Thead, Tr } from "@patternfly/react-table";

import { CustomRule, Rule, sets } from "./data";

export const customRuleSetId = (rule: CustomRule) =>
  rule.repository
    ? `repository:${rule.repository}:${rule.branch ?? "main"}`
    : `upload:${rule.owner ?? "Yuval Galanti"}`;

export const BundleRuleSets = ({
  rules,
  customRules,
  onSelect,
}: {
  rules: Rule[];
  customRules: CustomRule[];
  onSelect: (rule: Rule) => void;
}) => {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState<string[]>([]);
  const groups = sets
    .map((set) => ({
      id: set.id,
      name: set.name,
      description: set.description,
      owner: "Red Hat",
      repository: undefined as string | undefined,
      rules: rules.filter((rule) =>
        set.rules.some((item) => item.id === rule.id)
      ),
    }))
    .filter((group) => group.rules.length > 0);
  for (const rule of customRules) {
    const id = customRuleSetId(rule);
    let group = groups.find((item) => item.id === id);
    if (!group) {
      group = {
        id,
        name: t(
          rule.repository
            ? "discoverers.gitRuleSet"
            : "discoverers.uploadedRuleSet"
        ),
        description: rule.repository
          ? `${t("discoverers.gitSource")} · ${rule.branch ?? "main"}`
          : t("discoverers.uploadSource"),
        owner: rule.owner ?? "Yuval Galanti",
        repository: rule.repository,
        rules: [],
      };
      groups.push(group);
    }
    group.rules.push(rule);
  }
  const owner = (group: (typeof groups)[number]) =>
    group.repository && /^https?:\/\//i.test(group.repository) ? (
      <a href={group.repository} target="_blank" rel="noopener noreferrer">
        {group.repository} ↗
      </a>
    ) : (
      group.owner
    );
  return (
    <Table aria-label={t("discoverers.ruleSets")} variant="compact">
      <Thead>
        <Tr>
          <Th screenReaderText={t("discoverers.expandRuleSet")} />
          <Th>{t("discoverers.ruleSetAndRule")}</Th>
          <Th>{t("discoverers.description")}</Th>
          <Th>{t("discoverers.owner")}</Th>
        </Tr>
      </Thead>
      {groups.map((group, index) => (
        <Tbody key={group.id} isExpanded={expanded.includes(group.id)}>
          <Tr>
            <Td
              expand={{
                rowIndex: index,
                isExpanded: expanded.includes(group.id),
                onToggle: () =>
                  setExpanded((current) =>
                    current.includes(group.id)
                      ? current.filter((id) => id !== group.id)
                      : [...current, group.id]
                  ),
              }}
            />
            <Td>
              <strong>{group.name}</strong> ({group.rules.length})
            </Td>
            <Td>{group.description}</Td>
            <Td>{owner(group)}</Td>
          </Tr>
          {expanded.includes(group.id) &&
            group.rules.map((rule) => (
              <Tr key={rule.id}>
                <Td />
                <Td className="discovery-child-rule">
                  <Button
                    variant="link"
                    isInline
                    onClick={() => onSelect(rule)}
                  >
                    {rule.id}
                  </Button>
                </Td>
                <Td>{rule.description}</Td>
                <Td>{owner(group)}</Td>
              </Tr>
            ))}
        </Tbody>
      ))}
    </Table>
  );
};
