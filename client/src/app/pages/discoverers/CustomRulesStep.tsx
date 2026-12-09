import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Alert,
  Button,
  Content,
  Form,
  FormGroup,
  FormSelect,
  FormSelectOption,
  SearchInput,
  Tab,
  Tabs,
  TextArea,
  TextInput,
  Title,
} from "@patternfly/react-core";
import { Table, Tbody, Td, Th, Thead, Tr } from "@patternfly/react-table";

import { useFetchIdentities } from "@app/queries/identities";

import { type SetGroup, repositoryId } from "./BundleRuleSets";
import { RuleUploads } from "./RuleUploads";
import type { CustomRule } from "./data";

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

export function CustomRulesStep({
  draft,
  tab,
  onTab,
  chosen = [],
  customRuleIds = [],
  hasSource,
  sourceRequiredMessage = "discoverers.sourceRequired",
  manualContent,
  used = [],
  onRepositoryChange,
  onUpload,
}: {
  draft: RepositoryFields;
  tab: string | number;
  onTab: (key: string | number) => void;
  chosen?: SetGroup[];
  customRuleIds?: string[];
  hasSource?: boolean;
  sourceRequiredMessage?: string;
  manualContent?: ReactNode;
  used?: string[];
  onRepositoryChange: (key: keyof RepositoryFields, value: string) => void;
  onUpload?: (items: CustomRule[]) => void;
}) {
  const { t } = useTranslation();
  const [uploadOpen, setUploadOpen] = useState(false);
  const [filter, setFilter] = useState("");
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
      {hasSource !== undefined && (
        <Title headingLevel="h2">{t("discoveryRules.customRules")}</Title>
      )}
      {hasSource === false && (
        <Alert variant="warning" isInline title={t(sourceRequiredMessage)} />
      )}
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
          {manualContent ?? (
            <>
              <div className="discovery-heading-actions discovery-step-form">
                <SearchInput
                  aria-label={t("discoverers.filterFiles")}
                  placeholder={t("discoverers.filterFiles")}
                  value={filter}
                  onChange={(_, v) => setFilter(v)}
                />
                <Button onClick={() => setUploadOpen(true)}>
                  {t("discoverers.addFiles")}
                </Button>
              </div>
              <Table variant="compact" aria-label={t("discoverers.manualTab")}>
                <Thead>
                  <Tr>
                    <Th>{t("terms.name")}</Th>
                    <Th>{t("discoverers.numberOfRules")}</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {chosen
                    .filter(
                      (g) =>
                        g.custom &&
                        !g.repository &&
                        g.name.toLowerCase().includes(filter.toLowerCase())
                    )
                    .map((g) => (
                      <Tr key={g.id}>
                        <Td>{g.name}</Td>
                        <Td>
                          {
                            g.rules.filter((r) => customRuleIds.includes(r.id))
                              .length
                          }
                        </Td>
                      </Tr>
                    ))}
                </Tbody>
              </Table>
              {!chosen.some(
                (g) =>
                  g.custom &&
                  !g.repository &&
                  g.name.toLowerCase().includes(filter.toLowerCase())
              ) && <Content>{t("discoverers.noFiles")}</Content>}
            </>
          )}
        </Tab>
      </Tabs>
      {uploadOpen && onUpload && (
        <RuleUploads
          used={used}
          onClose={() => setUploadOpen(false)}
          onAdd={(items) => {
            onUpload(items);
            setUploadOpen(false);
          }}
        />
      )}
    </>
  );
}
