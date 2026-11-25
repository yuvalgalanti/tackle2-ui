import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import {
  Alert,
  Breadcrumb,
  BreadcrumbItem,
  Button,
  ButtonVariant,
  Card,
  CardBody,
  Content,
  FormSelect,
  FormSelectOption,
  Label,
  PageSection,
  SearchInput,
  Switch,
  Title,
  Toolbar,
  ToolbarContent,
  ToolbarItem,
} from "@patternfly/react-core";
import {
  ActionsColumn,
  Table,
  Tbody,
  Td,
  Th,
  Thead,
  Tr,
} from "@patternfly/react-table";

import { AdminPaths } from "@app/Paths";
import { useHasSomeScopes } from "@app/auth";
import { ConfirmDialog } from "@app/components/ConfirmDialog";
import {
  CustomRule,
  DiscoveryProfile,
  Rule,
  profiles,
  ruleYaml,
  seededCustomRules,
  selectableLabels,
  sets,
} from "@app/pages/discovery-rules";
import {
  AddDiscoveryRuleModal,
  NewDiscoveryRule,
} from "@app/pages/discovery-rules/AddDiscoveryRuleModal";
import {
  CreateDiscoveryProfileWizard,
  NewDiscoveryProfile,
} from "@app/pages/discovery-rules/CreateDiscoveryProfileWizard";

import "../discovery-rules/styles.css";

type Bundle = DiscoveryProfile & { enabled: boolean; builtIn: boolean };
type BundleRules = Record<string, CustomRule[]>;

const readState = <T,>(key: string, fallback: T): T => {
  try {
    const saved = window.sessionStorage.getItem(key);
    return saved ? (JSON.parse(saved) as T) : fallback;
  } catch {
    return fallback;
  }
};

const initialBundles = (
  builtInName: string,
  builtInDescription: string
): Bundle[] => {
  const saved = readState<Bundle[] | null>("discoverer-bundles-v2", null);
  if (saved)
    return saved.map((bundle) =>
      bundle.id === "java-default"
        ? {
            ...bundle,
            name:
              bundle.name === "discoverers.builtInBundleName"
                ? builtInName
                : bundle.name,
            description:
              bundle.description === "discoverers.builtInBundleDescription"
                ? builtInDescription
                : bundle.description,
          }
        : bundle
    );
  const legacy = readState<DiscoveryProfile[]>("discovery-profiles", profiles);
  const seededBundle =
    legacy.find((profile) => profile.id === "java-default") ?? profiles[0];
  return [
    seededBundle,
    ...legacy.filter((profile) => profile.id !== "java-default"),
  ].map((profile) => ({
    ...profile,
    name: profile.id === "java-default" ? builtInName : profile.name,
    description:
      profile.id === "java-default" ? builtInDescription : profile.description,
    builtIn: profile.id === "java-default",
    enabled: profile.id === "java-default",
  }));
};

const selectedStandardRules = (bundle: Bundle): Rule[] =>
  sets.flatMap((set) =>
    set.rules.filter((rule) =>
      bundle.ruleIds !== undefined
        ? bundle.ruleIds.includes(rule.id)
        : bundle.setIds.includes(set.id)
    )
  );

const selectedRules = (bundle: Bundle, customRules: BundleRules): Rule[] =>
  Array.from(
    new Map(
      [...selectedStandardRules(bundle), ...(customRules[bundle.id] ?? [])].map(
        (rule) => [rule.id, rule]
      )
    ).values()
  );

const includedRules = (bundle: Bundle, customRules: BundleRules): Rule[] => {
  const labels = bundle.labels ?? selectableLabels;
  return selectedRules(bundle, customRules).filter((rule) =>
    rule.labels.some((label) => labels.includes(label))
  );
};

const effectiveRuleIds = (
  bundles: Bundle[],
  customRules: BundleRules,
  technologyEnabled: boolean
) =>
  new Set(
    technologyEnabled
      ? bundles
          .filter((bundle) => bundle.enabled)
          .flatMap((bundle) => includedRules(bundle, customRules))
          .map((rule) => rule.id)
      : []
  );

export const Discoverers = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { bundleId } = useParams<{ bundleId: string }>();
  const canEdit = useHasSomeScopes(["settings:put"]);
  const [bundles, setBundles] = useState<Bundle[]>(() =>
    initialBundles(
      t("discoverers.builtInBundleName", {
        defaultValue: "Built-in discovery rules",
      }),
      t("discoverers.builtInBundleDescription", {
        defaultValue: "Seeded technology discovery rules and label selections.",
      })
    )
  );
  const [customRules, setCustomRules] = useState<BundleRules>(() =>
    readState(
      "discoverer-custom-rules-v2",
      readState("discovery-custom-rules", seededCustomRules)
    )
  );
  const [technologyEnabled, setTechnologyEnabled] = useState(() =>
    readState("discoverer-technology-enabled-v2", true)
  );
  const [wizardMode, setWizardMode] = useState<"create" | "edit" | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [addRuleOpen, setAddRuleOpen] = useState(false);
  const [selectedRule, setSelectedRule] = useState<Rule | null>(null);
  const [showYaml, setShowYaml] = useState(false);
  const [search, setSearch] = useState("");
  const [source, setSource] = useState("all");
  const [notice, setNotice] = useState("");

  const bundle = bundles.find((item) => item.id === bundleId);
  const editingBundle = bundles.find((item) => item.id === editingId);
  const deletingBundle = bundles.find((item) => item.id === deleteId);
  const customOptions = useMemo(
    () =>
      Array.from(
        new Map(
          Object.values(customRules)
            .flat()
            .map((rule) => [rule.id, rule])
        ).values()
      ),
    [customRules]
  );
  const effectiveIds = effectiveRuleIds(
    bundles,
    customRules,
    technologyEnabled
  );
  const filteredBundles = bundles.filter(
    (item) =>
      `${item.name} ${item.description}`
        .toLowerCase()
        .includes(search.toLowerCase()) &&
      (source === "all" || item.source === source)
  );

  useEffect(() => {
    window.sessionStorage.setItem(
      "discoverer-bundles-v2",
      JSON.stringify(bundles)
    );
  }, [bundles]);
  useEffect(() => {
    window.sessionStorage.setItem(
      "discoverer-custom-rules-v2",
      JSON.stringify(customRules)
    );
  }, [customRules]);
  useEffect(() => {
    window.sessionStorage.setItem(
      "discoverer-technology-enabled-v2",
      JSON.stringify(technologyEnabled)
    );
  }, [technologyEnabled]);

  const saveBundle = (values: NewDiscoveryProfile) => {
    const nextNumber =
      Math.max(
        0,
        ...bundles.map((item) =>
          Number(item.id.match(/^bundle-(\d+)$/)?.[1] ?? 0)
        )
      ) + 1;
    const id = editingBundle?.id ?? `bundle-${nextNumber}`;
    const updated: Bundle = {
      id,
      name: values.name.trim(),
      description: values.description.trim(),
      setIds: values.setIds,
      ruleIds: values.ruleIds,
      labels: values.labels,
      source: editingBundle?.source ?? "Custom",
      builtIn: editingBundle?.builtIn ?? false,
      enabled: editingBundle?.enabled ?? true,
      draft: values,
    };
    setBundles((current) =>
      editingBundle
        ? current.map((item) => (item.id === id ? updated : item))
        : [...current, updated]
    );
    setCustomRules((current) => ({
      ...current,
      [id]: customOptions.filter((rule) =>
        values.customRuleIds.includes(rule.id)
      ),
    }));
    setWizardMode(null);
    setEditingId(null);
    setNotice(
      t(
        editingBundle
          ? "discoverers.bundleUpdated"
          : "discoverers.bundleCreated"
      )
    );
    navigate(`${AdminPaths.technologyDiscovery}/bundles/${id}`);
  };

  const addCustomRule = (values: NewDiscoveryRule) => {
    if (!bundle) return;
    const rule: CustomRule = {
      id: values.name.trim().toLowerCase().replace(/\s+/g, "-"),
      description: values.description || values.name,
      labels: ["discovery=technology"],
      method: values.source === "manual" ? "YAML rule" : "Repository",
      condition: values.source === "manual" ? values.yaml : values.repository,
      outcome: "Custom discovery rule",
      outcomeType: "Tag",
      source:
        values.source === "manual"
          ? "Uploaded YAML"
          : values.repositoryType === "svn"
            ? "Subversion repository"
            : "Git repository",
      repository:
        values.source === "repository" ? values.repository : undefined,
      branch: values.source === "repository" ? values.branch : undefined,
    };
    setCustomRules((current) => ({
      ...current,
      [bundle.id]: [...(current[bundle.id] ?? []), rule],
    }));
    setNotice(t("discoverers.ruleAdded"));
  };

  const proposedCoverage = (values: NewDiscoveryProfile) => {
    const id = editingBundle?.id ?? "preview-bundle";
    const candidate: Bundle = {
      id,
      name: values.name,
      description: values.description,
      setIds: values.setIds,
      ruleIds: values.ruleIds,
      labels: values.labels,
      source: editingBundle?.source ?? "Custom",
      builtIn: editingBundle?.builtIn ?? false,
      enabled: editingBundle?.enabled ?? true,
    };
    const nextBundles = editingBundle
      ? bundles.map((item) => (item.id === id ? candidate : item))
      : [...bundles, candidate];
    const nextCustomRules = {
      ...customRules,
      [id]: customOptions.filter((rule) =>
        values.customRuleIds.includes(rule.id)
      ),
    };
    return effectiveRuleIds(nextBundles, nextCustomRules, technologyEnabled)
      .size;
  };

  const toggleBundle = (id: string) =>
    setBundles((current) =>
      current.map((item) =>
        item.id === id ? { ...item, enabled: !item.enabled } : item
      )
    );

  const startEdit = (id: string) => {
    setEditingId(id);
    setWizardMode("edit");
  };

  const heading = bundle
    ? bundle.name
    : bundleId
      ? t("discoverers.bundleNotFound")
      : t("discoverers.technologyDiscovery");

  return (
    <PageSection hasBodyWrapper={false} className="discovery-rules-page">
      <div className="discovery-heading">
        <div>
          {bundleId ? (
            <Breadcrumb>
              <BreadcrumbItem>
                <Link to={AdminPaths.discoverers}>
                  {t("discoverers.title")}
                </Link>
              </BreadcrumbItem>
              <BreadcrumbItem>
                <Link to={AdminPaths.technologyDiscovery}>
                  {t("discoverers.technologyDiscovery")}
                </Link>
              </BreadcrumbItem>
              <BreadcrumbItem isActive>{heading}</BreadcrumbItem>
            </Breadcrumb>
          ) : pathname === AdminPaths.technologyDiscovery ? (
            <Breadcrumb>
              <BreadcrumbItem>
                <Link to={AdminPaths.discoverers}>
                  {t("discoverers.title")}
                </Link>
              </BreadcrumbItem>
              <BreadcrumbItem isActive>
                {t("discoverers.technologyDiscovery")}
              </BreadcrumbItem>
            </Breadcrumb>
          ) : null}
          <Title headingLevel="h1">
            {pathname === AdminPaths.discoverers
              ? t("discoverers.title")
              : heading}
          </Title>
          {pathname === AdminPaths.technologyDiscovery && (
            <Content component="p">
              {t("discoverers.technologyDescription")}
            </Content>
          )}
        </div>
        <Switch
          id="discoverers-experience-switch"
          label={t("discoverers.newExperienceSwitch")}
          isChecked
          onChange={() => navigate(AdminPaths.discoveryRules)}
        />
      </div>
      <Alert variant="info" isInline title={t("discoverers.prototypeTitle")}>
        {t("discoverers.prototypeBody")}
      </Alert>
      {notice && <Alert variant="success" isInline title={notice} />}

      {pathname === AdminPaths.discoverers ? (
        <Card>
          <CardBody>
            <Table aria-label={t("discoverers.title")} variant="compact">
              <Thead>
                <Tr>
                  <Th width={20}>{t("discoverers.discoverer")}</Th>
                  <Th width={40}>{t("discoverers.description")}</Th>
                  <Th width={15}>{t("discoverers.ruleBundles")}</Th>
                  <Th width={15}>{t("discoverers.effectiveRulesLabel")}</Th>
                  <Th width={10}>{t("discoverers.enabled")}</Th>
                </Tr>
              </Thead>
              <Tbody>
                <Tr>
                  <Td>{t("discoverers.languageDiscovery")}</Td>
                  <Td>
                    {t("discoverers.languageDescription")}{" "}
                    {t("discoverers.languageNoRules")}
                  </Td>
                  <Td>—</Td>
                  <Td>—</Td>
                  <Td>
                    <Switch
                      id="language-discovery-toggle"
                      aria-label={t("discoverers.languageDiscovery")}
                      isChecked
                      isDisabled
                    />
                  </Td>
                </Tr>
                <Tr>
                  <Td>
                    <Button
                      variant="link"
                      onClick={() => navigate(AdminPaths.technologyDiscovery)}
                    >
                      {t("discoverers.technologyDiscovery")}
                    </Button>
                  </Td>
                  <Td>{t("discoverers.technologyDescription")}</Td>
                  <Td>{bundles.length}</Td>
                  <Td>{effectiveIds.size}</Td>
                  <Td>
                    <Switch
                      id="technology-discovery-toggle"
                      aria-label={t("discoverers.technologyDiscovery")}
                      isChecked={technologyEnabled}
                      isDisabled={!canEdit}
                      onChange={(_event, checked) =>
                        setTechnologyEnabled(checked)
                      }
                    />
                  </Td>
                </Tr>
              </Tbody>
            </Table>
          </CardBody>
        </Card>
      ) : !bundleId ? (
        <>
          <Card>
            <CardBody>
              <div className="discovery-heading">
                <div>
                  <Title headingLevel="h2">
                    {t("discoverers.ruleBundles")}
                  </Title>
                  <Content>{t("discoverers.bundleDescription")}</Content>
                </div>
                {canEdit && (
                  <Button onClick={() => setWizardMode("create")}>
                    {t("discoverers.createBundle")}
                  </Button>
                )}
              </div>
              {!technologyEnabled && (
                <Alert
                  variant="info"
                  isInline
                  title={t("discoverers.technologyOffExplanation")}
                />
              )}
              <Toolbar>
                <ToolbarContent>
                  <ToolbarItem>
                    <SearchInput
                      aria-label={t("discoverers.searchBundles")}
                      placeholder={t("discoverers.searchBundles")}
                      value={search}
                      onChange={(_event, value) => setSearch(value)}
                      onClear={() => setSearch("")}
                    />
                  </ToolbarItem>
                  <ToolbarItem>
                    <FormSelect
                      aria-label={t("discoverers.source")}
                      value={source}
                      onChange={(_event, value) => setSource(value)}
                    >
                      <FormSelectOption
                        value="all"
                        label={t("discoverers.allSources")}
                      />
                      <FormSelectOption
                        value="Seeded"
                        label={t("discoverers.builtIn")}
                      />
                      <FormSelectOption
                        value="Custom"
                        label={t("discoverers.custom")}
                      />
                    </FormSelect>
                  </ToolbarItem>
                </ToolbarContent>
              </Toolbar>
              <Table
                aria-label={t("discoverers.ruleBundles")}
                variant="compact"
              >
                <Thead>
                  <Tr>
                    <Th>{t("discoverers.bundle")}</Th>
                    <Th>{t("discoverers.description")}</Th>
                    <Th>{t("discoverers.source")}</Th>
                    <Th>{t("discoverers.ruleSets")}</Th>
                    <Th>{t("discoverers.rules")}</Th>
                    <Th>{t("discoverers.status")}</Th>
                    {canEdit && (
                      <Th screenReaderText={t("actions.rowActions")} />
                    )}
                  </Tr>
                </Thead>
                <Tbody>
                  {filteredBundles.map((item) => (
                    <Tr key={item.id}>
                      <Td>
                        <Button
                          variant="link"
                          onClick={() =>
                            navigate(
                              `${AdminPaths.technologyDiscovery}/bundles/${item.id}`
                            )
                          }
                        >
                          {item.name}
                        </Button>
                      </Td>
                      <Td>{item.description}</Td>
                      <Td>
                        {item.builtIn
                          ? t("discoverers.builtIn")
                          : t("discoverers.custom")}
                      </Td>
                      <Td>{item.setIds.length}</Td>
                      <Td>{includedRules(item, customRules).length}</Td>
                      <Td>
                        {canEdit ? (
                          <Switch
                            id={`bundle-toggle-${item.id}`}
                            aria-label={`${item.name}: ${t("discoverers.enabled")}`}
                            isChecked={item.enabled}
                            onChange={() => toggleBundle(item.id)}
                          />
                        ) : item.enabled ? (
                          t("discoverers.enabled")
                        ) : (
                          t("discoverers.disabled")
                        )}
                      </Td>
                      {canEdit && (
                        <Td isActionCell>
                          <ActionsColumn
                            items={[
                              {
                                title: t("actions.edit"),
                                onClick: () => startEdit(item.id),
                              },
                              ...(!item.builtIn
                                ? [
                                    {
                                      title: t("actions.delete"),
                                      onClick: () => setDeleteId(item.id),
                                      isDanger: true,
                                    },
                                  ]
                                : []),
                            ]}
                          />
                        </Td>
                      )}
                    </Tr>
                  ))}
                </Tbody>
              </Table>
              {filteredBundles.length === 0 && (
                <Content>{t("discoverers.noMatches")}</Content>
              )}
            </CardBody>
          </Card>
        </>
      ) : bundle ? (
        <>
          <Card>
            <CardBody>
              <div className="discovery-heading">
                <div>
                  <Content>{bundle.description}</Content>
                  <Content>
                    {bundle.builtIn
                      ? t("discoverers.builtInExplanation")
                      : t("discoverers.customExplanation")}
                  </Content>
                </div>
                {canEdit && (
                  <Button onClick={() => startEdit(bundle.id)}>
                    {t("discoverers.editBundle")}
                  </Button>
                )}
              </div>
              <div className="discovery-summary">
                <div>
                  <strong>
                    {technologyEnabled && bundle.enabled
                      ? includedRules(bundle, customRules).length
                      : 0}
                  </strong>
                  <span>{t("discoverers.effectiveRulesLabel")}</span>
                </div>
                <div>
                  <strong>{bundle.setIds.length}</strong>
                  <span>{t("discoverers.ruleSets")}</span>
                </div>
                <div>
                  <strong>
                    {bundle.labels?.length ?? selectableLabels.length}
                  </strong>
                  <span>{t("discoverers.labels")}</span>
                </div>
              </div>
              {!technologyEnabled && (
                <Alert
                  variant="info"
                  isInline
                  title={t("discoverers.technologyOffExplanation")}
                />
              )}
              {technologyEnabled && !bundle.enabled && (
                <Alert
                  variant="info"
                  isInline
                  title={t("discoverers.bundleOffExplanation")}
                />
              )}
              {bundle.draft?.customRuleRepository && (
                <Content>
                  {t("discoverers.sourceReference")}:{" "}
                  {bundle.draft.customRuleRepository}
                  {bundle.draft.customRuleBranch
                    ? ` (${bundle.draft.customRuleBranch})`
                    : ""}
                </Content>
              )}
              {bundle.draft?.customRuleYaml && (
                <Content>{t("discoverers.uploadedSourceReference")}</Content>
              )}
              <Content>{t("discoverers.sourceReferenceHelp")}</Content>
              <Content>{t("discoverers.legacyLabelHelp")}</Content>
            </CardBody>
          </Card>
          <Card>
            <CardBody>
              <Title headingLevel="h2">{t("discoverers.ruleSets")}</Title>
              <Table aria-label={t("discoverers.ruleSets")} variant="compact">
                <Thead>
                  <Tr>
                    <Th>{t("discoverers.ruleSet")}</Th>
                    <Th>{t("discoverers.description")}</Th>
                    <Th>{t("discoverers.language")}</Th>
                    <Th>{t("discoverers.rules")}</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {sets
                    .filter((set) => bundle.setIds.includes(set.id))
                    .map((set) => (
                      <Tr key={set.id}>
                        <Td>{set.name}</Td>
                        <Td>{set.description}</Td>
                        <Td>{set.language}</Td>
                        <Td>{set.rules.length}</Td>
                      </Tr>
                    ))}
                </Tbody>
              </Table>
              <Title headingLevel="h2" className="discovery-section-title">
                {t("discoverers.rules")}
              </Title>
              <Table aria-label={t("discoverers.rules")} variant="compact">
                <Thead>
                  <Tr>
                    <Th>ID</Th>
                    <Th>{t("discoverers.description")}</Th>
                    <Th>{t("discoverers.outcome")}</Th>
                    <Th>{t("discoverers.status")}</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {selectedStandardRules(bundle).map((rule) => (
                    <Tr key={rule.id}>
                      <Td>
                        <Button
                          variant="link"
                          onClick={() => {
                            setSelectedRule(rule);
                            setShowYaml(false);
                          }}
                        >
                          {rule.id}
                        </Button>
                      </Td>
                      <Td>{rule.description}</Td>
                      <Td>{rule.outcomeType}</Td>
                      <Td>
                        {!technologyEnabled
                          ? t("discoverers.excludedTechnology")
                          : !bundle.enabled
                            ? t("discoverers.excludedBundle")
                            : includedRules(bundle, customRules).some(
                                  (item) => item.id === rule.id
                                )
                              ? t("discoverers.included")
                              : t("discoverers.excludedLabels")}
                      </Td>
                    </Tr>
                  ))}
                </Tbody>
              </Table>
              <div className="discovery-heading discovery-section-title">
                <Title headingLevel="h2">{t("discoverers.customRules")}</Title>
                {canEdit && (
                  <Button onClick={() => setAddRuleOpen(true)}>
                    {t("discoveryRules.addRule")}
                  </Button>
                )}
              </div>
              <Table
                aria-label={t("discoverers.customRules")}
                variant="compact"
              >
                <Thead>
                  <Tr>
                    <Th>ID</Th>
                    <Th>{t("discoverers.description")}</Th>
                    <Th>{t("discoverers.source")}</Th>
                    <Th>{t("discoverers.sourceReference")}</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {(customRules[bundle.id] ?? []).map((rule) => (
                    <Tr key={rule.id}>
                      <Td>
                        <Button
                          variant="link"
                          onClick={() => {
                            setSelectedRule(rule);
                            setShowYaml(false);
                          }}
                        >
                          {rule.id}
                        </Button>
                      </Td>
                      <Td>{rule.description}</Td>
                      <Td>{rule.source}</Td>
                      <Td>{rule.repository ?? "—"}</Td>
                    </Tr>
                  ))}
                </Tbody>
              </Table>
              {(customRules[bundle.id] ?? []).length === 0 && (
                <Content>{t("discoverers.noCustomRules")}</Content>
              )}
            </CardBody>
          </Card>
          {selectedRule && (
            <Card>
              <CardBody>
                <div className="discovery-heading">
                  <Title headingLevel="h2">{selectedRule.id}</Title>
                  <Button variant="link" onClick={() => setSelectedRule(null)}>
                    {t("actions.close")}
                  </Button>
                </div>
                <Content>{selectedRule.description}</Content>
                <dl className="discovery-details">
                  <dt>{t("discoverers.matchingMethod")}</dt>
                  <dd>{selectedRule.method}</dd>
                  <dt>{t("discoverers.looksFor")}</dt>
                  <dd>{selectedRule.condition}</dd>
                  <dt>{t("discoverers.outcome")}</dt>
                  <dd>
                    {selectedRule.outcomeType}: {selectedRule.outcome}
                  </dd>
                  <dt>{t("discoverers.labels")}</dt>
                  <dd>
                    {selectedRule.labels.map((label) => (
                      <Label key={label}>{label}</Label>
                    ))}
                  </dd>
                </dl>
                <Button
                  variant="secondary"
                  onClick={() => setShowYaml(!showYaml)}
                >
                  {showYaml
                    ? t("discoveryRules.hideYaml")
                    : t("discoveryRules.viewYaml")}
                </Button>
                {showYaml && (
                  <pre className="discovery-yaml">{ruleYaml(selectedRule)}</pre>
                )}
              </CardBody>
            </Card>
          )}
        </>
      ) : (
        <Alert
          variant="danger"
          isInline
          title={t("discoverers.bundleNotFound")}
        />
      )}

      <AddDiscoveryRuleModal
        isOpen={addRuleOpen}
        onClose={() => setAddRuleOpen(false)}
        onSave={addCustomRule}
      />
      <ConfirmDialog
        isOpen={deletingBundle !== undefined}
        titleIconVariant="warning"
        title={t("discoverers.deleteBundle")}
        message={
          <>
            {t("discoverers.deleteBundleMessage")}
            <br />
            <strong>{deletingBundle?.name}</strong>
          </>
        }
        confirmBtnLabel={t("actions.delete")}
        confirmBtnVariant={ButtonVariant.danger}
        cancelBtnLabel={t("actions.cancel")}
        onCancel={() => setDeleteId(null)}
        onClose={() => setDeleteId(null)}
        onConfirm={() => {
          if (!deletingBundle || deletingBundle.builtIn) return;
          setBundles((current) =>
            current.filter((item) => item.id !== deletingBundle.id)
          );
          setCustomRules((current) => {
            const next = { ...current };
            delete next[deletingBundle.id];
            return next;
          });
          setDeleteId(null);
          setNotice(t("discoverers.bundleDeleted"));
        }}
      />
      {wizardMode && (
        <CreateDiscoveryProfileWizard
          kind="bundle"
          existingNames={bundles
            .filter((item) => item.id !== editingId)
            .map((item) => item.name)}
          ruleSets={sets.map((set) => ({
            id: set.id,
            name: set.name,
            description: set.description,
            detail: `${set.language} · ${set.rules.length} ${t("discoverers.rules")}`,
          }))}
          rules={sets.flatMap((set) =>
            set.rules.map((rule) => ({
              id: rule.id,
              name: rule.id,
              description: rule.description,
              detail: set.name,
              groupId: set.id,
            }))
          )}
          customRules={customOptions.map((rule) => ({
            id: rule.id,
            name: rule.id,
            description: rule.description,
            detail: rule.repository ?? rule.source,
          }))}
          supportedLabels={selectableLabels}
          currentCoverage={effectiveIds.size}
          getCoverage={proposedCoverage}
          initialProfile={
            editingBundle
              ? {
                  name: editingBundle.name,
                  description: editingBundle.description,
                  setIds: editingBundle.setIds,
                  ruleIds:
                    editingBundle.ruleIds ??
                    sets
                      .filter((set) => editingBundle.setIds.includes(set.id))
                      .flatMap((set) => set.rules.map((rule) => rule.id)),
                  customRuleIds: (customRules[editingBundle.id] ?? []).map(
                    (rule) => rule.id
                  ),
                  labels: editingBundle.labels ?? selectableLabels,
                  customRulesSource:
                    editingBundle.draft?.customRulesSource ?? "manual",
                  customRuleYaml: editingBundle.draft?.customRuleYaml ?? "",
                  customRuleRepository:
                    editingBundle.draft?.customRuleRepository ?? "",
                  customRuleBranch: editingBundle.draft?.customRuleBranch ?? "",
                  additionalTargetLabels:
                    editingBundle.draft?.additionalTargetLabels ?? "",
                  additionalSourceLabels:
                    editingBundle.draft?.additionalSourceLabels ?? "",
                  excludedRuleLabels:
                    editingBundle.draft?.excludedRuleLabels ?? "",
                }
              : undefined
          }
          onClose={() => {
            setWizardMode(null);
            setEditingId(null);
          }}
          onSave={saveBundle}
        />
      )}
    </PageSection>
  );
};

export default Discoverers;
