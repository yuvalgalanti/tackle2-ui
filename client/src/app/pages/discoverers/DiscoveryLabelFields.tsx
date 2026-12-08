import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Button,
  FormGroup,
  Label,
  LabelGroup,
  TextInput,
} from "@patternfly/react-core";

import { MultiSelect } from "@app/components/FilterToolbar/components/MultiSelect";

import { MetadataLabels, type SetGroup } from "./BundleRuleSets";
export const splitLabels = (text = "") => [
  ...new Set(
    text
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
  ),
];
export function DiscoveryLabelFields({
  groups,
  options,
  labels,
  excluded,
  onLabels,
  onExcluded,
}: {
  groups: SetGroup[];
  options: string[];
  labels: string[];
  excluded: string[];
  onLabels: (v: string[]) => void;
  onExcluded: (v: string[]) => void;
}) {
  const { t } = useTranslation();
  const [input, setInput] = useState("");
  const available = [
    ...new Set([
      ...options,
      ...labels,
      ...groups.flatMap((g) => [
        ...g.labels,
        ...g.rules.flatMap((r) => r.labels),
      ]),
    ]),
  ].filter((l) => l !== "konveyor.io/include=always");
  const add = () => {
    onExcluded([...new Set([...excluded, ...splitLabels(input)])]);
    setInput("");
  };
  return (
    <>
      <FormGroup label={t("discoverers.assignedLabels")}>
        {groups.map((g) => (
          <div key={g.id}>
            {g.name} <MetadataLabels labels={g.labels} />
          </div>
        ))}
      </FormGroup>
      <FormGroup
        label={t("discoverers.additionalLabels")}
        fieldId="discovery-label-picker-input"
      >
        <MultiSelect
          toggleId="discovery-label-picker"
          ariaLabel={t("discoverers.additionalLabels")}
          placeholderText={t("discoverers.addLabelPlaceholder")}
          onCreate={(label) => onLabels([...labels, label])}
          hasChips
          hasCheckbox
          options={available.map((value) => ({ value, label: value }))}
          values={labels}
          onSelect={(v) =>
            v &&
            onLabels(
              labels.includes(v)
                ? labels.filter((l) => l !== v)
                : [...labels, v]
            )
          }
          onClear={() => onLabels([])}
        />
      </FormGroup>
      <FormGroup
        label={t("discoveryRules.excludedRuleLabels")}
        fieldId="excluded-discovery-label"
      >
        <div className="discovery-heading-actions">
          <TextInput
            id="excluded-discovery-label"
            value={input}
            onChange={(_, v) => setInput(v)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                add();
              }
            }}
          />
          <Button variant="secondary" isDisabled={!input.trim()} onClick={add}>
            {t("terms.add")}
          </Button>
        </div>
        <LabelGroup>
          {excluded.map((l) => (
            <Label
              key={l}
              onClose={() => onExcluded(excluded.filter((x) => x !== l))}
            >
              {l}
            </Label>
          ))}
        </LabelGroup>
      </FormGroup>
    </>
  );
}
