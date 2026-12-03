import { useMemo } from "react";
import { yupResolver } from "@hookform/resolvers/yup";
import { Controller, useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import * as yup from "yup";
import {
  Alert,
  Card,
  CardBody,
  CardHeader,
  CardTitle,
  Checkbox,
  Content,
  Form,
  FormGroup,
  Gallery,
  Modal,
  Radio,
  TextArea,
  TextInput,
  Title,
  Wizard,
  WizardHeader,
  WizardStep,
} from "@patternfly/react-core";

export type DiscoveryTargetOption = {
  id: string;
  name: string;
  description: string;
  detail: string;
  groupId?: string;
};

export type NewRuleBundle = {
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

type SelectionField = "setIds" | "ruleIds" | "customRuleIds" | "labels";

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
  ruleSets,
  rules,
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
  ruleSets: DiscoveryTargetOption[];
  rules: DiscoveryTargetOption[];
  customRules: DiscoveryTargetOption[];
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
    defaultValues: initialBundle ?? defaults,
  });
  const name = useWatch({ control, name: "name" }) ?? "";
  const description = useWatch({ control, name: "description" }) ?? "";
  const setIds = useWatch({ control, name: "setIds" }) ?? [];
  const ruleIds = useWatch({ control, name: "ruleIds" }) ?? [];
  const customRuleIds = useWatch({ control, name: "customRuleIds" }) ?? [];
  const labels = useWatch({ control, name: "labels" }) ?? [];
  const customRulesSource = useWatch({ control, name: "customRulesSource" });
  const customRuleRepository =
    useWatch({ control, name: "customRuleRepository" }) ?? "";
  const customRuleBranch =
    useWatch({ control, name: "customRuleBranch" }) ?? "";
  const additionalTargetLabels =
    useWatch({ control, name: "additionalTargetLabels" }) ?? "";
  const additionalSourceLabels =
    useWatch({ control, name: "additionalSourceLabels" }) ?? "";
  const excludedRuleLabels =
    useWatch({ control, name: "excludedRuleLabels" }) ?? "";
  const selectedCount = setIds.length + ruleIds.length + customRuleIds.length;
  const nameValid =
    name.trim().length >= 3 &&
    description.length <= 250 &&
    !existingNames.some(
      (existing) => existing.toLowerCase() === name.trim().toLowerCase()
    );
  const selectedRuleCount = ruleIds.length;

  const toggleSelection = (
    field: SelectionField,
    id: string,
    checked: boolean
  ) => {
    const current = getValues(field);
    setValue(
      field,
      checked ? [...current, id] : current.filter((value) => value !== id),
      { shouldValidate: true, shouldDirty: true }
    );
    if (field === "setIds") {
      const relatedRuleIds = rules
        .filter((rule) => rule.groupId === id)
        .map((rule) => rule.id);
      const currentRuleIds = getValues("ruleIds");
      setValue(
        "ruleIds",
        checked
          ? Array.from(new Set([...currentRuleIds, ...relatedRuleIds]))
          : currentRuleIds.filter((ruleId) => !relatedRuleIds.includes(ruleId)),
        { shouldValidate: true, shouldDirty: true }
      );
    }
  };

  const targetCards = (
    field: SelectionField,
    options: DiscoveryTargetOption[],
    selected: string[]
  ) => (
    <Gallery hasGutter className="discovery-target-gallery">
      {options.map((option) => {
        const cardId = `discovery-target-${field}-${option.id}`;
        return (
          <Card
            key={cardId}
            id={cardId}
            isSelectable
            isSelected={selected.includes(option.id)}
          >
            <CardHeader
              selectableActions={{
                selectableActionId: `${cardId}-check`,
                selectableActionAriaLabelledby: cardId,
                name: cardId,
                onChange: (_event, checked) =>
                  toggleSelection(field, option.id, checked),
                hasNoOffset: true,
              }}
            >
              <CardTitle>{option.name}</CardTitle>
            </CardHeader>
            <CardBody>
              <Content>{option.description}</Content>
              <small>{option.detail}</small>
            </CardBody>
          </Card>
        );
      })}
    </Gallery>
  );

  const isEditing = Boolean(initialBundle);
  const wizardTitle = t(
    direct
      ? "discoverers.editDirectRules"
      : isEditing
        ? "discoverers.editBundle"
        : "discoverers.createBundle"
  );

  return (
    <Modal isOpen aria-label={wizardTitle} variant="large">
      <Wizard
        isVisitRequired={!isEditing}
        onClose={onClose}
        header={<WizardHeader title={wizardTitle} onClose={onClose} />}
      >
        {!direct && (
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
                <Content component="p">
                  {t("discoverers.bundleDetailsHelp")}
                </Content>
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
        )}

        <WizardStep
          id="discovery-bundle-targets"
          name={t("discoveryRules.discoveryTargets")}
          footer={{ isNextDisabled: selectedCount === 0 }}
        >
          <Content>
            <Title headingLevel="h3" size="xl">
              {t("discoveryRules.discoveryTargets")}
            </Title>
            <Content component="p">
              {t("discoveryRules.discoveryTargetsHelp")}
            </Content>
          </Content>
          <Title headingLevel="h4" className="discovery-section-title">
            {t("discoverers.ruleSets")}
          </Title>
          {targetCards("setIds", ruleSets, setIds)}
          <Title headingLevel="h4" className="discovery-section-title">
            {t("discoverers.rulesTitle")}
          </Title>
          {targetCards("ruleIds", rules, ruleIds)}
          <Title headingLevel="h4" className="discovery-section-title">
            {t("discoveryRules.customRules")}
          </Title>
          {targetCards("customRuleIds", customRules, customRuleIds)}
        </WizardStep>

        <WizardStep
          id="discovery-bundle-advanced"
          name={t("discoveryRules.advancedStep")}
        >
          <Content>
            <Title headingLevel="h3" size="xl">
              {t("discoveryRules.advancedStep")}
            </Title>
            <Content component="p">{t("discoveryRules.advancedHelp")}</Content>
          </Content>
          <Form onSubmit={(event) => event.preventDefault()}>
            <Title headingLevel="h4" className="discovery-section-title">
              {t("discoveryRules.customRules")}
            </Title>
            <FormGroup
              label={t("discoveryRules.customRulesSource")}
              fieldId="new-bundle-custom-source"
            >
              <Controller
                control={control}
                name="customRulesSource"
                render={({ field }) => (
                  <>
                    <Radio
                      id="new-bundle-custom-manual"
                      name="new-bundle-custom-source"
                      label={t("discoveryRules.uploadManually")}
                      isChecked={field.value === "manual"}
                      onChange={() => field.onChange("manual")}
                    />
                    <Radio
                      id="new-bundle-custom-repository"
                      name="new-bundle-custom-source"
                      label={t("discoveryRules.fromRepository")}
                      isChecked={field.value === "repository"}
                      onChange={() => field.onChange("repository")}
                    />
                  </>
                )}
              />
            </FormGroup>
            {customRulesSource === "manual" ? (
              <FormGroup
                label={t("discoveryRules.ruleYaml")}
                fieldId="new-bundle-rule-yaml"
              >
                <Controller
                  control={control}
                  name="customRuleYaml"
                  render={({ field }) => (
                    <TextArea
                      id="new-bundle-rule-yaml"
                      value={field.value}
                      onChange={(_, value) => field.onChange(value)}
                      rows={5}
                    />
                  )}
                />
              </FormGroup>
            ) : (
              <>
                <FormGroup
                  label={t("discoveryRules.sourceRepository")}
                  fieldId="new-bundle-rule-repository"
                >
                  <Controller
                    control={control}
                    name="customRuleRepository"
                    render={({ field }) => (
                      <TextInput
                        id="new-bundle-rule-repository"
                        value={field.value}
                        onChange={(_, value) => field.onChange(value)}
                      />
                    )}
                  />
                </FormGroup>
                <FormGroup
                  label={t("discoveryRules.branch")}
                  fieldId="new-bundle-rule-branch"
                >
                  <Controller
                    control={control}
                    name="customRuleBranch"
                    render={({ field }) => (
                      <TextInput
                        id="new-bundle-rule-branch"
                        value={field.value}
                        onChange={(_, value) => field.onChange(value)}
                      />
                    )}
                  />
                </FormGroup>
              </>
            )}
            <Title headingLevel="h4" className="discovery-section-title">
              {t("discoveryRules.labels")}
            </Title>
            <FormGroup
              label={t("discoveryRules.discoveryLabels")}
              fieldId="new-bundle-discovery-labels"
            >
              {supportedLabels.map((label) => (
                <Checkbox
                  key={label}
                  id={`new-bundle-label-${label}`}
                  label={label}
                  isChecked={labels.includes(label)}
                  onChange={(_event, checked) =>
                    toggleSelection("labels", label, checked)
                  }
                />
              ))}
            </FormGroup>
            {(
              [
                ["additionalTargetLabels", "additionalTargetLabels"],
                ["additionalSourceLabels", "additionalSourceLabels"],
                ["excludedRuleLabels", "excludedRuleLabels"],
              ] as const
            ).map(([fieldName, label]) => (
              <FormGroup
                key={fieldName}
                label={t(`discoveryRules.${label}`)}
                fieldId={`new-bundle-${fieldName}`}
              >
                <Controller
                  control={control}
                  name={fieldName}
                  render={({ field }) => (
                    <TextInput
                      id={`new-bundle-${fieldName}`}
                      value={field.value}
                      onChange={(_, value) => field.onChange(value)}
                      placeholder={t("discoveryRules.commaSeparatedLabels")}
                    />
                  )}
                />
              </FormGroup>
            ))}
          </Form>
        </WizardStep>

        <WizardStep
          id="discovery-bundle-review"
          name={t("discoveryRules.reviewStep")}
          footer={{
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
            <span>{setIds.length}</span>
            <strong>{t("discoverers.rulesTitle")}</strong>
            <span>{selectedRuleCount}</span>
            <strong>{t("discoveryRules.customRules")}</strong>
            <span>{customRuleIds.length}</span>
            <strong>{t("discoveryRules.discoveryLabels")}</strong>
            <span>{labels.join(", ") || "—"}</span>
            <strong>{t("discoveryRules.sourceRepository")}</strong>
            <span>{customRuleRepository || "—"}</span>
            <strong>{t("discoveryRules.branch")}</strong>
            <span>{customRuleBranch || "—"}</span>
            <strong>{t("discoveryRules.additionalTargetLabels")}</strong>
            <span>{additionalTargetLabels || "—"}</span>
            <strong>{t("discoveryRules.additionalSourceLabels")}</strong>
            <span>{additionalSourceLabels || "—"}</span>
            <strong>{t("discoveryRules.excludedRuleLabels")}</strong>
            <span>{excludedRuleLabels || "—"}</span>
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
