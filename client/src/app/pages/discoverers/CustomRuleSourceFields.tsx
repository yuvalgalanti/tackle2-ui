import { type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import {
  Alert,
  Form,
  FormGroup,
  FormSelect,
  FormSelectOption,
  Tab,
  Tabs,
  TextArea,
  TextInput,
} from "@patternfly/react-core";

import { useFetchIdentities } from "@app/queries/identities";

import { type SetGroup, repositoryId } from "./RuleSetsTable";

export type RepositoryFields = {
  repositoryName?: string;
  repositoryDescription?: string;
  repositoryType?: string;
  rootPath?: string;
  credential?: string;
  customRuleRepository: string;
  customRuleBranch: string;
};

export const isValidRepository = (url: string) =>
  /^(https?:\/\/|ssh:\/\/|git@)\S+$/i.test(url);

export function repositoryReference(values: RepositoryFields): SetGroup {
  const url = values.customRuleRepository.trim();
  return {
    id: repositoryId(url, values.customRuleBranch, values.rootPath),
    name:
      values.repositoryName?.trim() ||
      url.split("/").filter(Boolean).pop() ||
      url,
    description:
      values.repositoryDescription?.trim() ||
      [values.repositoryType || "Git", values.customRuleBranch, values.rootPath]
        .filter(Boolean)
        .join(" · "),
    labels: [],
    rules: [],
    owner: url,
    repository: url,
    repositoryFields: {
      repositoryType: values.repositoryType,
      rootPath: values.rootPath,
      credential: values.credential,
      customRuleBranch: values.customRuleBranch,
    },
    custom: true,
    reference: true,
  };
}

export function CustomRuleSourceFields({
  draft,
  tab,
  onTab,
  manualContent,
  onRepositoryChange,
}: {
  draft: RepositoryFields;
  tab: string | number;
  onTab: (key: string | number) => void;
  manualContent: ReactNode;
  onRepositoryChange: (key: keyof RepositoryFields, value: string) => void;
}) {
  const { t } = useTranslation();
  const { identitiesByKind } = useFetchIdentities();
  const repo = draft.customRuleRepository.trim();
  const repositoryField = (
    key: "rootPath" | "customRuleBranch" | "customRuleRepository",
    label: string
  ) => (
    <FormGroup label={t(label)} fieldId={key}>
      <TextInput
        id={key}
        value={draft[key] || ""}
        onChange={(_, value) => onRepositoryChange(key, value)}
      />
    </FormGroup>
  );
  return (
    <>
      <Tabs activeKey={tab} onSelect={(_, k) => onTab(k)}>
        <Tab eventKey="repository" title={t("discoverers.repositoryTab")}>
          <Form className="discovery-step-form">
            <FormGroup label={t("terms.name")} fieldId="repo-rule-name">
              <TextInput
                id="repo-rule-name"
                value={draft.repositoryName ?? ""}
                onChange={(_, v) => onRepositoryChange("repositoryName", v)}
              />
            </FormGroup>
            <FormGroup
              label={t("discoveryRules.description")}
              fieldId="repo-rule-description"
            >
              <TextArea
                id="repo-rule-description"
                value={draft.repositoryDescription ?? ""}
                onChange={(_, v) =>
                  onRepositoryChange("repositoryDescription", v)
                }
              />
            </FormGroup>
            <FormGroup
              label={t("discoveryRules.repositoryType")}
              fieldId="repo-type"
            >
              <FormSelect
                id="repo-type"
                value={draft.repositoryType}
                onChange={(_, v) => onRepositoryChange("repositoryType", v)}
              >
                {["Git", "Subversion"].map((v) => (
                  <FormSelectOption key={v} value={v} label={v} />
                ))}
              </FormSelect>
            </FormGroup>
            {repositoryField(
              "customRuleRepository",
              "discoveryRules.sourceRepository"
            )}
            {repo && !isValidRepository(repo) && (
              <Alert
                variant="warning"
                isInline
                title={t("discoverers.invalidRepository")}
              />
            )}
            {repositoryField("customRuleBranch", "discoveryRules.branch")}
            {repositoryField("rootPath", "discoverers.rootPath")}
            <FormGroup
              label={t("discoverers.credentials")}
              fieldId="repo-credentials"
            >
              <FormSelect
                id="repo-credentials"
                value={draft.credential || ""}
                onChange={(_, v) => onRepositoryChange("credential", v)}
              >
                <FormSelectOption value="" label="—" />
                {(identitiesByKind.source ?? []).map((i) => (
                  <FormSelectOption
                    key={i.id}
                    value={String(i.id)}
                    label={i.name}
                  />
                ))}
              </FormSelect>
            </FormGroup>
          </Form>
        </Tab>
        <Tab eventKey="manual" title={t("discoverers.manualTab")}>
          {manualContent}
        </Tab>
      </Tabs>
    </>
  );
}
