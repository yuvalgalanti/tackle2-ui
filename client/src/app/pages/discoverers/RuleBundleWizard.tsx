import { useMemo, useState } from "react";
import { yupResolver } from "@hookform/resolvers/yup";
import { Controller, useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import * as yup from "yup";
import {
  Alert,
  Button,
  Content,
  Form,
  FormGroup,
  FormSelect,
  FormSelectOption,
  Modal,
  SearchInput,
  Tab,
  Tabs,
  TextArea,
  TextInput,
  Title,
  Wizard,
  WizardHeader,
  WizardStep,
} from "@patternfly/react-core";
import { Table, Tbody, Td, Th, Thead, Tr } from "@patternfly/react-table";

import { useFetchIdentities } from "@app/queries/identities";

import {
  BundleRuleSets,
  type SetGroup,
  groupedRules,
  repositoryId,
} from "./BundleRuleSets";
import { DiscoveryLabelFields, splitLabels } from "./DiscoveryLabelFields";
import { RuleUploads } from "./RuleUploads";
import { type CustomRule, sets } from "./data";

export type NewRuleBundle = {
  repositoryType?: string;
  rootPath?: string;
  credential?: string;
  uploads?: CustomRule[];
  name: string;
  description: string;
  setIds: string[];
  ruleIds: string[];
  customRuleIds: string[];
  labels: string[];
  customRulesSource: "manual" | "repository";
  customRuleYaml: string;
  customRuleRepository: string;
  customRuleBranch: string;
  additionalTargetLabels: string;
  additionalSourceLabels: string;
  excludedRuleLabels: string;
};

const defaults: NewRuleBundle = {
  name: "",
  description: "",
  setIds: [],
  ruleIds: [],
  customRuleIds: [],
  labels: ["discovery=language", "discovery=technology"],
  customRulesSource: "manual",
  customRuleYaml: "",
  customRuleRepository: "",
  customRuleBranch: "",
  additionalTargetLabels: "",
  additionalSourceLabels: "",
  excludedRuleLabels: "",
};

export const RuleBundleWizard = ({
  direct = false,
  existingNames,
  catalog,
  customRules,
  supportedLabels,
  initialBundle,
  currentCoverage,
  getCoverage,
  onClose,
  onSave,
}: {
  direct?: boolean;
  existingNames: string[];
  catalog: SetGroup[];
  customRules: CustomRule[];
  supportedLabels: string[];
  initialBundle?: NewRuleBundle;
  currentCoverage?: number;
  getCoverage?: (bundle: NewRuleBundle) => number;
  onClose: () => void;
  onSave: (bundle: NewRuleBundle) => void;
}) => {
  const { t } = useTranslation();
  const schema = useMemo(
    () =>
      yup.object({
        name: yup
          .string()
          .trim()
          .min(3)
          .required()
          .test(
            "unique-name",
            t("discoveryRules.nameAlreadyUsed"),
            (name) =>
              !existingNames.some(
                (existing) => existing.toLowerCase() === name?.toLowerCase()
              )
          ),
        repositoryType: yup.string(),
        rootPath: yup.string(),
        credential: yup.string(),
        uploads: yup.array().of(yup.mixed<CustomRule>().defined()),
        description: yup.string().max(250).defined(),
        setIds: yup.array().of(yup.string().defined()).defined(),
        ruleIds: yup.array().of(yup.string().defined()).defined(),
        customRuleIds: yup.array().of(yup.string().defined()).defined(),
        labels: yup.array().of(yup.string().defined()).defined(),
        customRulesSource: yup.mixed<"manual" | "repository">().required(),
        customRuleYaml: yup.string().defined(),
        customRuleRepository: yup.string().defined(),
        customRuleBranch: yup.string().defined(),
        additionalTargetLabels: yup.string().defined(),
        additionalSourceLabels: yup.string().defined(),
        excludedRuleLabels: yup.string().defined(),
      }),
    [existingNames, t]
  );
  const {
    control,
    setValue,
    getValues,
    handleSubmit,
    formState: { errors },
  } = useForm<NewRuleBundle>({
    resolver: yupResolver(schema),
    mode: "all",
    defaultValues: {
      ...defaults,
      ...initialBundle,
      uploads: [],
      repositoryType: initialBundle?.repositoryType ?? "Git",
    },
  });
  const draft = useWatch({ control }) as NewRuleBundle;
  const { name, description, setIds, ruleIds, customRuleIds, labels } = draft;
  const uploads = draft.uploads ?? [];
  const [tab, setTab] = useState<string | number>("repository");
  const [uploadOpen, setUploadOpen] = useState(false);
  const [filter, setFilter] = useState("");
  const { identitiesByKind } = useFetchIdentities();
  const addedGroups = groupedRules([], uploads, t);
  const groups = catalog
    .map((g) => ({
      ...g,
      rules: [
        ...g.rules,
        ...(addedGroups.find((a) => a.id === g.id)?.rules ?? []),
      ],
    }))
    .concat(addedGroups.filter((a) => !catalog.some((g) => g.id === a.id)));
  const checked = (g: SetGroup) => {
    if (!g.rules.length) return setIds.includes(g.id);
    const ids = g.custom ? customRuleIds : ruleIds;
    const count = g.rules.filter((r) => ids.includes(r.id)).length;
    return count === 0 ? false : count === g.rules.length ? true : null;
  };
  const chosen = groups.filter((g) => checked(g) !== false);
  const toggle = (g: SetGroup, on: boolean) => {
    if (
      !on &&
      g.reference &&
      g.id ===
        repositoryId(
          draft.customRuleRepository.trim(),
          draft.customRuleBranch,
          draft.rootPath
        )
    )
      setValue("customRuleRepository", "");
    const field = g.custom ? "customRuleIds" : "ruleIds";
    const ids = g.rules.map((r) => r.id);
    setValue(
      field,
      on
        ? [...new Set([...getValues(field), ...ids])]
        : getValues(field).filter((id) => !ids.includes(id))
    );
    setValue(
      "setIds",
      on ? [...new Set([...setIds, g.id])] : setIds.filter((id) => id !== g.id)
    );
  };
  const repo = draft.customRuleRepository.trim();
  const hasSource = chosen.length > 0 || !!repo;
  const validSource =
    hasSource && (!repo || /^(https?:\/\/|ssh:\/\/|git@)\S+$/i.test(repo));
  const repositoryField = (
    key: "rootPath" | "customRuleBranch" | "customRuleRepository",
    label: string
  ) => (
    <FormGroup label={t(label)} fieldId={key}>
      <TextInput
        id={key}
        value={draft[key] || ""}
        onChange={(_, v) => {
          const oldId = repositoryId(
            repo,
            draft.customRuleBranch,
            draft.rootPath
          );
          setValue(
            "setIds",
            getValues("setIds").filter((id) => id !== oldId)
          );
          setValue(key, v);
        }}
      />
    </FormGroup>
  );
  const nameValid =
    name.trim().length >= 3 &&
    description.length <= 250 &&
    !existingNames.some(
      (existing) => existing.toLowerCase() === name.trim().toLowerCase()
    );
  const isEditing = Boolean(initialBundle);
  const wizardTitle = t(
    direct
      ? "discoverers.editDirectRules"
      : isEditing
        ? "discoverers.editBundle"
        : "discoverers.createBundle"
  );

  const details = (
    <WizardStep
      id="discovery-bundle-details"
      name={t("discoverers.bundleDetails")}
      footer={{ isNextDisabled: !nameValid }}
    >
      <Form isHorizontal onSubmit={(event) => event.preventDefault()}>
        <Content>
          <Title headingLevel="h3" size="xl">
            {t("discoverers.bundleDetails")}
          </Title>
          <Content component="p">{t("discoverers.bundleDetailsHelp")}</Content>
        </Content>
        <FormGroup
          label={t("discoverers.bundleName")}
          isRequired
          fieldId="new-discovery-bundle-name"
        >
          <Controller
            control={control}
            name="name"
            render={({ field }) => (
              <TextInput
                id="new-discovery-bundle-name"
                value={field.value}
                onChange={(_, value) => field.onChange(value)}
                validated={errors.name ? "error" : "default"}
              />
            )}
          />
          {errors.name && <Content>{errors.name.message}</Content>}
        </FormGroup>
        <FormGroup
          label={t("discoveryRules.description")}
          fieldId="new-discovery-bundle-description"
        >
          <Controller
            control={control}
            name="description"
            render={({ field }) => (
              <TextArea
                id="new-discovery-bundle-description"
                value={field.value}
                onChange={(_, value) => field.onChange(value)}
                validated={errors.description ? "error" : "default"}
              />
            )}
          />
        </FormGroup>
      </Form>
    </WizardStep>
  );
  return (
    <Modal isOpen aria-label={wizardTitle} variant="large" width={1300}>
      <Wizard
        isVisitRequired={!isEditing}
        onClose={onClose}
        header={<WizardHeader title={wizardTitle} onClose={onClose} />}
      >
        {!direct && !isEditing && details}
        <WizardStep
          id="discovery-bundle-targets"
          name={t("discoverers.ruleSetsTitle")}
        >
          <Title headingLevel="h2">{t("discoverers.ruleSetsTitle")}</Title>
          <BundleRuleSets groups={groups} selection={{ checked, toggle }} />
        </WizardStep>
        {!direct && isEditing && details}
        <WizardStep
          id="discovery-bundle-advanced"
          name={t("discoveryRules.advancedStep")}
          steps={[
            <WizardStep
              key="custom"
              id="discovery-custom"
              name={t("discoveryRules.customRules")}
              footer={{ isNextDisabled: !validSource }}
            >
              <Title headingLevel="h2">{t("discoveryRules.customRules")}</Title>
              {!hasSource && (
                <Alert
                  variant="warning"
                  isInline
                  title={t("discoverers.sourceRequired")}
                />
              )}
              <Tabs activeKey={tab} onSelect={(_, k) => setTab(k)}>
                <Tab
                  eventKey="repository"
                  title={t("discoverers.repositoryTab")}
                >
                  <Form className="discovery-step-form">
                    <FormGroup
                      label={t("discoveryRules.repositoryType")}
                      fieldId="repo-type"
                    >
                      <FormSelect
                        id="repo-type"
                        value={draft.repositoryType}
                        onChange={(_, v) => setValue("repositoryType", v)}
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
                    {repo && !validSource && (
                      <Alert
                        variant="warning"
                        isInline
                        title={t("discoverers.invalidRepository")}
                      />
                    )}
                    {repositoryField(
                      "customRuleBranch",
                      "discoveryRules.branch"
                    )}
                    {repositoryField("rootPath", "discoverers.rootPath")}
                    <FormGroup
                      label={t("discoverers.credentials")}
                      fieldId="repo-credentials"
                    >
                      <FormSelect
                        id="repo-credentials"
                        value={draft.credential || ""}
                        onChange={(_, v) => setValue("credential", v)}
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
                  <Table
                    variant="compact"
                    aria-label={t("discoverers.manualTab")}
                  >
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
                                g.rules.filter((r) =>
                                  customRuleIds.includes(r.id)
                                ).length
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
                </Tab>
              </Tabs>
              {uploadOpen && (
                <RuleUploads
                  used={[
                    ...sets.flatMap((s) => s.rules),
                    ...customRules,
                    ...uploads,
                  ].map((r) => r.id)}
                  onClose={() => setUploadOpen(false)}
                  onAdd={(items) => {
                    setValue("uploads", [...uploads, ...items]);
                    setValue("customRuleIds", [
                      ...customRuleIds,
                      ...items.map((r) => r.id),
                    ]);
                    setUploadOpen(false);
                  }}
                />
              )}
            </WizardStep>,
            <WizardStep
              key="labels"
              id="discovery-labels"
              name={t("discoverers.labels")}
            >
              <Title headingLevel="h2">{t("discoverers.labels")}</Title>
              <Form isHorizontal className="discovery-step-form">
                <DiscoveryLabelFields
                  groups={chosen}
                  labels={labels}
                  options={supportedLabels}
                  excluded={splitLabels(draft.excludedRuleLabels)}
                  onLabels={(v) => setValue("labels", v)}
                  onExcluded={(v) =>
                    setValue("excludedRuleLabels", v.join(", "))
                  }
                />
              </Form>
            </WizardStep>,
          ]}
        />
        <WizardStep
          id="discovery-bundle-review"
          name={t("discoveryRules.reviewStep")}
          footer={{
            isNextDisabled: !validSource || !nameValid,
            nextButtonText: t(
              isEditing ? "actions.save" : "discoverers.createBundle"
            ),
            onNext: () => {
              void handleSubmit(onSave)();
            },
          }}
        >
          <Content>
            <Title headingLevel="h3" size="xl">
              {t("discoveryRules.reviewStep")}
            </Title>
            <Content component="p">
              {t(
                direct
                  ? "discoverers.reviewDirectRulesHelp"
                  : "discoverers.reviewBundleHelp"
              )}
            </Content>
          </Content>
          <div className="discovery-review-details">
            {!direct && (
              <>
                <strong>{t("discoverers.bundleName")}</strong>
                <span>{name}</span>
                <strong>{t("discoveryRules.description")}</strong>
                <span>{description || "—"}</span>
              </>
            )}
            <strong>{t("discoverers.ruleSets")}</strong>
            <span>{chosen.map((g) => g.name).join(", ") || "—"}</span>
            <strong>{t("discoverers.rulesTitle")}</strong>
            <span>{ruleIds.length + customRuleIds.length}</span>
            <strong>{t("discoveryRules.customRules")}</strong>
            <span>{customRuleIds.length}</span>
            <strong>{t("discoveryRules.discoveryLabels")}</strong>
            <span>{labels.join(", ") || "—"}</span>
            <strong>{t("discoveryRules.repositoryType")}</strong>
            <span>{repo ? draft.repositoryType : "—"}</span>
            <strong>{t("discoveryRules.sourceRepository")}</strong>
            <span>{repo || "—"}</span>
            <strong>{t("discoveryRules.branch")}</strong>
            <span>{draft.customRuleBranch || "—"}</span>
            <strong>{t("discoverers.rootPath")}</strong>
            <span>{draft.rootPath || "—"}</span>
            <strong>{t("discoverers.credentials")}</strong>
            <span>
              {identitiesByKind.source?.find(
                (i) => String(i.id) === draft.credential
              )?.name || "—"}
            </span>
            <strong>{t("discoveryRules.excludedRuleLabels")}</strong>
            <span>{draft.excludedRuleLabels || "—"}</span>
            {getCoverage && currentCoverage !== undefined && (
              <>
                <strong>{t("discoverers.coverageChange")}</strong>
                <span>
                  {currentCoverage} → {getCoverage(getValues())}{" "}
                  {t("discoverers.rules")}
                </span>
              </>
            )}
          </div>
          <Alert
            variant="info"
            isInline
            title={t("discoverers.prototypeTitle")}
          >
            {t("discoverers.prototypeBody")}
          </Alert>
        </WizardStep>
      </Wizard>
    </Modal>
  );
};
