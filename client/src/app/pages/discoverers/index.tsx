import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Link,
  Navigate,
  useLocation,
  useNavigate,
  useParams,
} from "react-router-dom";
import {
  Alert,
  Breadcrumb,
  BreadcrumbItem,
  Button,
  ButtonVariant,
  Card,
  CardBody,
  CardTitle,
  Content,
  DescriptionList,
  DescriptionListDescription,
  DescriptionListGroup,
  DescriptionListTerm,
  FormSelect,
  FormSelectOption,
  Label,
  Modal,
  ModalBody,
  ModalHeader,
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
import { useDiscoveryRulesLayout } from "@app/components/DiscoveryRulesLayout";
import { AddDiscoveryRuleModal } from "@app/pages/discoverers/AddDiscoveryRuleModal";
import {
  NewRuleBundle,
  RuleBundleWizard,
} from "@app/pages/discoverers/RuleBundleWizard";
import {
  CustomRule,
  DiscoveryBundleSeed,
  Rule,
  ruleYaml,
  seedBundles,
  seededCustomRules,
  selectableLabels,
  sets,
} from "@app/pages/discoverers/data";

import { BundleLabels } from "./BundleLabels";
import {
  BundleRuleSets,
  RulesTable,
  type SetGroup,
  customRuleSetId,
  groupedRules,
  isGitRuleSet,
} from "./BundleRuleSets";
import { repositoryReference } from "./CustomRulesStep";
import { splitLabels } from "./DiscoveryLabelFields";
import "./styles.css";

type Bundle = DiscoveryBundleSeed & {
  enabled: boolean;
  builtIn: boolean;
  createdAt?: string;
  customRuleIds?: string[];
  exclusions?: string[];
  references?: SetGroup[];
  lastSync?: Record<string, string>;
  disabledRuleSetIds?: string[];
};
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
  return seedBundles.map((seed) => ({
    ...seed,
    name: seed.id === "java-default" ? builtInName : seed.name,
    description:
      seed.id === "java-default" ? builtInDescription : seed.description,
    builtIn: seed.id === "java-default",
    enabled: seed.id === "java-default",
  }));
};

const selectedStandardRules = (bundle: DiscoveryBundleSeed): Rule[] =>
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
  const excluded =
    bundle.exclusions ?? splitLabels(bundle.draft?.excludedRuleLabels);
  const disabled = new Set(bundle.disabledRuleSetIds);
  const disabledRuleIds = new Set([
    ...sets
      .filter((set) => disabled.has(set.id))
      .flatMap((set) => set.rules.map((rule) => rule.id)),
    ...(customRules[bundle.id] ?? [])
      .filter((rule) => disabled.has(customRuleSetId(rule)))
      .map((rule) => rule.id),
  ]);
  return selectedRules(bundle, customRules).filter(
    (rule) =>
      !disabledRuleIds.has(rule.id) &&
      !rule.labels.some(
        (l) => l !== "konveyor.io/include=always" && excluded.includes(l)
      ) &&
      rule.labels.some(
        (label) =>
          label !== "konveyor.io/include=always" && labels.includes(label)
      )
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

const directConfigId = "technology";
const directCustomRules = Array.from(
  new Map(
    seedBundles
      .flatMap((seed) => seededCustomRules[seed.id] ?? [])
      .map((rule) => [rule.id, rule])
  ).values()
);
const directSeed = {
  id: directConfigId,
  description: "",
  source: "Seeded",
  builtIn: false,
  enabled: true,
  setIds: [...new Set(seedBundles.flatMap((seed) => seed.setIds))],
  ruleIds: [
    ...new Set(
      seedBundles.flatMap((seed) =>
        selectedStandardRules(seed).map((rule) => rule.id)
      )
    ),
  ],
  labels: [
    ...new Set(seedBundles.flatMap((seed) => seed.labels ?? selectableLabels)),
  ],
} satisfies Omit<Bundle, "name">;

export const Discoverers = () => {
  const { layout } = useDiscoveryRulesLayout();
  const { bundleId } = useParams<{ bundleId: string }>();
  const direct = layout === "direct";

  if (direct && bundleId) {
    return <Navigate to={AdminPaths.technologyDiscovery} replace />;
  }

  return <DiscoverersContent key={layout} direct={direct} />;
};

const DiscoverersContent = ({ direct }: { direct: boolean }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const pathname = location.pathname.replace(/\/+$/, "");
  const { bundleId } = useParams<{ bundleId: string }>();
  const canEdit = useHasSomeScopes(["settings:put"]);
  const bundlesKey = direct
    ? "discoverer-direct-config-v1"
    : "discoverer-bundles-v2";
  const rulesKey = direct
    ? "discoverer-direct-custom-rules-v1"
    : "discoverer-custom-rules-v4";
  const enabledKey = direct
    ? "discoverer-direct-enabled-v1"
    : "discoverer-technology-enabled-v2";
  const [bundles, setBundles] = useState<Bundle[]>(() =>
    direct
      ? readState<Bundle[]>(bundlesKey, [
          { ...directSeed, name: t("discoverers.technologyDiscovery") },
        ])
      : initialBundles(
          t("discoverers.builtInBundleName", {
            defaultValue: "Built-in discovery rules",
          }),
          t("discoverers.builtInBundleDescription", {
            defaultValue:
              "Seeded technology discovery rules and label selections.",
          })
        )
  );
  const [customRuleCatalog, setCustomRules] = useState<BundleRules>(() =>
    direct
      ? readState<BundleRules>(rulesKey, {
          [directConfigId]: directCustomRules,
        })
      : readState(
          rulesKey,
          (() => {
            const existing = readState<BundleRules | null>(
              "discoverer-custom-rules-v3",
              readState<BundleRules | null>("discoverer-custom-rules-v2", null)
            );
            if (!existing) return seededCustomRules;
            const examples = seededCustomRules["team-examples"];
            const exampleIds = new Set(examples.map((rule) => rule.id));
            const teamRules = existing["team-examples"] ?? [];
            return {
              ...existing,
              "java-default": (existing["java-default"] ?? []).filter(
                (rule) => !exampleIds.has(rule.id)
              ),
              "team-examples": [
                ...teamRules,
                ...examples.filter(
                  (example) => !teamRules.some((rule) => rule.id === example.id)
                ),
              ],
            };
          })()
        )
  );
  const [technologyEnabled, setTechnologyEnabled] = useState(() =>
    readState(enabledKey, true)
  );
  const [wizardMode, setWizardMode] = useState<"create" | "edit" | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletion, setDeletion] = useState<{
    group: SetGroup;
    rule?: Rule;
  } | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [addRuleOpen, setAddRuleOpen] = useState(false);
  const [selectedRule, setSelectedRule] = useState<Rule | null>(null);
  const [showYaml, setShowYaml] = useState(false);
  const [search, setSearch] = useState("");
  const [source, setSource] = useState("all");
  const [notice, setNotice] = useState("");

  const isOverview = pathname === AdminPaths.discoverers;
  const detailId = direct && !isOverview ? directConfigId : bundleId;
  const bundle = bundles.find((item) => item.id === detailId);
  const customRules: BundleRules = Object.fromEntries(
    bundles.map((item) => [
      item.id,
      (customRuleCatalog[item.id] ?? []).filter(
        (rule) => !item.customRuleIds || item.customRuleIds.includes(rule.id)
      ),
    ])
  );
  const editingBundle = bundles.find((item) => item.id === editingId);
  const deletingBundle = bundles.find((item) => item.id === deleteId);
  const customOptions = useMemo(
    () =>
      Array.from(
        new Map(
          Object.values(customRuleCatalog)
            .flat()
            .map((rule) => [rule.id, rule])
        ).values()
      ),
    [customRuleCatalog]
  );
  const availableGroups = groupedRules(
    sets.flatMap((set) => set.rules),
    customOptions,
    t
  );
  const addReferences = (groups: SetGroup[], refs: SetGroup[]) => {
    const unique = new Map(refs.map((ref) => [ref.id, ref]));
    groups.forEach((group) => unique.set(group.id, group));
    return [...unique.values()];
  };
  const catalog = addReferences(
    availableGroups,
    bundles.flatMap((item) => item.references ?? [])
  );
  const groupsFor = (item: Bundle) =>
    addReferences(
      groupedRules(selectedStandardRules(item), customRules[item.id] ?? [], t),
      item.references ?? []
    );
  const groups = bundle ? groupsFor(bundle) : [];
  const setKey = new URLSearchParams(location.search).get("ruleSet");
  const activeGroup = groups.find((g) => g.id === setKey);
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
    window.sessionStorage.setItem(bundlesKey, JSON.stringify(bundles));
  }, [bundles, bundlesKey]);
  useEffect(() => {
    window.sessionStorage.setItem(rulesKey, JSON.stringify(customRuleCatalog));
  }, [customRuleCatalog, rulesKey]);
  useEffect(() => {
    window.sessionStorage.setItem(
      enabledKey,
      JSON.stringify(technologyEnabled)
    );
  }, [enabledKey, technologyEnabled]);

  const saveBundle = (values: NewRuleBundle) => {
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
      draft: { ...values, uploads: undefined },
      customRuleIds: values.customRuleIds,
      lastSync: editingBundle?.lastSync,
      exclusions: splitLabels(values.excludedRuleLabels),
      references: catalog.filter(
        (g) => g.reference && values.setIds.includes(g.id)
      ),

      createdAt: editingBundle
        ? editingBundle.createdAt
        : new Date().toISOString(),
    };
    const url = values.customRuleRepository.trim();
    if (url) {
      const ref = repositoryReference(values);
      updated.setIds = [...new Set([...updated.setIds, ref.id])];
      updated.references = [
        ...(updated.references ?? []).filter((item) => item.id !== ref.id),
        ref,
      ];
    }
    setBundles((current) =>
      editingBundle
        ? current.map((item) => (item.id === id ? updated : item))
        : [...current, updated]
    );
    setCustomRules((current) => ({
      ...current,
      [id]: Array.from(
        new Map(
          [
            ...(current[id] ?? []),
            ...customOptions.filter((rule) =>
              values.customRuleIds.includes(rule.id)
            ),
            ...(values.uploads ?? []),
          ].map((rule) => [rule.id, rule])
        ).values()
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

  const addCustomRule = (rules: CustomRule[], reference?: SetGroup) => {
    if (!bundle) return;
    setCustomRules((current) => ({
      ...current,
      [bundle.id]: [...(current[bundle.id] ?? []), ...rules],
    }));
    setBundles((current) =>
      current.map((item) => {
        if (item.id !== bundle.id) return item;
        return {
          ...item,
          customRuleIds: item.customRuleIds && [
            ...new Set([
              ...item.customRuleIds,
              ...rules.map((rule) => rule.id),
            ]),
          ],
          setIds: reference
            ? [...new Set([...item.setIds, reference.id])]
            : item.setIds,
          references: reference
            ? [
                ...(item.references ?? []).filter(
                  (ref) => ref.id !== reference.id
                ),
                reference,
              ]
            : item.references,
        };
      })
    );
    setAddRuleOpen(false);
    setNotice(
      t(direct ? "discoverers.directRuleAdded" : "discoverers.ruleAdded")
    );
  };

  const proposedCoverage = (values: NewRuleBundle) => {
    const id = editingBundle?.id ?? "preview-bundle";
    const candidate: Bundle = {
      id,
      exclusions: splitLabels(values.excludedRuleLabels),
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
      [id]: [...customOptions, ...(values.uploads ?? [])].filter((rule) =>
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

  function syncRuleSet(group: SetGroup) {
    if (!bundle || !canEdit || !group.custom) return;
    if (isGitRuleSet(group)) {
      const syncedAt = new Date().toISOString();
      setBundles((current) =>
        current.map((item) =>
          item.id === bundle.id
            ? { ...item, lastSync: { ...item.lastSync, [group.id]: syncedAt } }
            : item
        )
      );
    }
    setNotice(t("discoverers.mockSyncComplete", { name: group.name }));
  }

  const confirmDeletion = deletion && (
    <ConfirmDialog
      isOpen
      titleIconVariant="warning"
      title={t(
        deletion.rule ? "discoverers.deleteRule" : "discoverers.deleteRuleSet"
      )}
      message={t("discoverers.removeFromDiscovery", {
        name: deletion.rule?.id ?? deletion.group.name,
      })}
      confirmBtnLabel={t("actions.delete")}
      confirmBtnVariant={ButtonVariant.danger}
      cancelBtnLabel={t("actions.cancel")}
      onCancel={() => setDeletion(null)}
      onClose={() => setDeletion(null)}
      onConfirm={() => {
        if (!bundle || !canEdit || (!deletion.rule && !deletion.group.custom))
          return;
        const { group, rule } = deletion;
        const removedIds = new Set(
          rule ? [rule.id] : group.rules.map((entry) => entry.id)
        );
        const removeSet =
          !rule || (group.rules.length === 1 && !group.reference);
        setBundles((current) =>
          current.map((item) => {
            if (item.id !== bundle.id) return item;
            const lastSync = { ...item.lastSync };
            if (removeSet) delete lastSync[group.id];
            return {
              ...item,
              lastSync,
              disabledRuleSetIds: removeSet
                ? item.disabledRuleSetIds?.filter((id) => id !== group.id)
                : item.disabledRuleSetIds,
              setIds: removeSet
                ? item.setIds.filter((id) => id !== group.id)
                : item.setIds,
              ruleIds: selectedStandardRules(item)
                .map((entry) => entry.id)
                .filter((id) => !removedIds.has(id)),
              customRuleIds: item.customRuleIds?.filter(
                (id) => !removedIds.has(id)
              ),
              references: removeSet
                ? item.references?.filter((ref) => ref.id !== group.id)
                : item.references,
              draft:
                removeSet &&
                group.reference &&
                item.draft?.customRuleRepository &&
                repositoryReference(item.draft).id === group.id
                  ? { ...item.draft, customRuleRepository: "" }
                  : item.draft,
            };
          })
        );
        setCustomRules((current) => ({
          ...current,
          [bundle.id]: (current[bundle.id] ?? []).filter(
            (entry) => !removedIds.has(entry.id)
          ),
        }));
        setDeletion(null);
        if (setKey && removeSet) navigate(pathname, { replace: true });
      }}
    />
  );

  const technologyDescription = t(
    direct
      ? "discoverers.directTechnologyDescription"
      : "discoverers.technologyDescription"
  );
  const heading = direct
    ? t("discoverers.technologyDiscovery")
    : bundle
      ? bundle.name
      : bundleId
        ? t("discoverers.bundleNotFound")
        : t("discoverers.technologyDiscovery");

  if (setKey && bundle)
    return (
      <PageSection hasBodyWrapper={false} className="discovery-rules-page">
        <Breadcrumb>
          <BreadcrumbItem>
            <Link to={AdminPaths.discoverers}>{t("discoverers.title")}</Link>
          </BreadcrumbItem>
          {!direct && (
            <BreadcrumbItem>
              <Link to={AdminPaths.technologyDiscovery}>
                {t("discoverers.technologyDiscovery")}
              </Link>
            </BreadcrumbItem>
          )}
          <BreadcrumbItem>
            <Link to={pathname}>{heading}</Link>
          </BreadcrumbItem>
          <BreadcrumbItem isActive>
            {activeGroup?.name ?? t("discoverers.unknownSet")}
          </BreadcrumbItem>
        </Breadcrumb>
        <Title headingLevel="h1">
          {activeGroup?.name ?? t("discoverers.unknownSet")}
        </Title>
        {activeGroup && (
          <>
            <Content>{activeGroup.description}</Content>
            <Card>
              <CardTitle>{t("discoverers.rulesTitle")}</CardTitle>
              <CardBody>
                <RulesTable
                  group={activeGroup}
                  onDelete={
                    canEdit
                      ? (rule) => setDeletion({ group: activeGroup, rule })
                      : undefined
                  }
                  onSelect={(r) => {
                    setSelectedRule(r);
                    setShowYaml(false);
                  }}
                />
                {!activeGroup.rules.length && (
                  <Content>{t("discoverers.referenceOnly")}</Content>
                )}
              </CardBody>
            </Card>
          </>
        )}
        {confirmDeletion}
        {selectedRule && (
          <Modal
            isOpen
            variant="large"
            aria-label={selectedRule.id}
            onClose={() => setSelectedRule(null)}
          >
            <ModalHeader title={selectedRule.id} />
            <ModalBody>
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
            </ModalBody>
          </Modal>
        )}
      </PageSection>
    );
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
          <div className="discovery-heading discovery-title-row">
            <Title headingLevel="h1">
              {pathname === AdminPaths.discoverers
                ? t("discoverers.title")
                : heading}
            </Title>
            {bundle && canEdit && (
              <div className="discovery-heading-actions">
                {!direct && (
                  <Button onClick={() => startEdit(bundle.id)}>
                    {t("discoverers.editBundle")}
                  </Button>
                )}
                <Button
                  variant={ButtonVariant.secondary}
                  onClick={() => setAddRuleOpen(true)}
                >
                  {t("discoverers.addCustomRule")}
                </Button>
              </div>
            )}
          </div>
          {bundle && !direct && (
            <Content component="p">
              {bundle.description}{" "}
              {bundle.builtIn
                ? t("discoverers.builtInExplanation")
                : t("discoverers.customExplanation")}
            </Content>
          )}
          {pathname === AdminPaths.technologyDiscovery && (
            <Content component="p">{technologyDescription}</Content>
          )}
        </div>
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
                  {!direct && (
                    <Th width={15}>{t("discoverers.ruleBundles")}</Th>
                  )}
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
                  {!direct && <Td>—</Td>}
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
                  <Td>{technologyDescription}</Td>
                  {!direct && <Td>{bundles.length}</Td>}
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
      ) : !detailId ? (
        <>
          <Card>
            <CardBody>
              <div className="discovery-heading discovery-bundle-heading">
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
                      <Td>{groupsFor(item).length}</Td>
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
            <CardTitle>
              {t(
                direct
                  ? "discoverers.directDetails"
                  : "discoverers.bundleDetails"
              )}
            </CardTitle>
            <CardBody>
              <DescriptionList columnModifier={{ default: "1Col", md: "2Col" }}>
                {!direct && (
                  <DescriptionListGroup>
                    <DescriptionListTerm>
                      {t("discoverers.createdDate")}
                    </DescriptionListTerm>
                    <DescriptionListDescription>
                      {bundle.createdAt ||
                      seedBundles.some((item) => item.id === bundle.id)
                        ? new Date(
                            bundle.createdAt ?? "2026-11-17T10:00:00Z"
                          ).toLocaleDateString(undefined, {
                            year: "numeric",
                            month: "long",
                            day: "numeric",
                          })
                        : t("discoverers.dateUnavailable")}
                    </DescriptionListDescription>
                  </DescriptionListGroup>
                )}
                <DescriptionListGroup>
                  <DescriptionListTerm>
                    {t("discoverers.numberOfRuleSets")}
                  </DescriptionListTerm>
                  <DescriptionListDescription>
                    {groups.length}
                  </DescriptionListDescription>
                </DescriptionListGroup>
                <DescriptionListGroup>
                  <DescriptionListTerm>
                    {t("discoverers.numberOfRules")}
                  </DescriptionListTerm>
                  <DescriptionListDescription>
                    {direct
                      ? selectedRules(bundle, customRules).length
                      : selectedStandardRules(bundle).length +
                        (customRules[bundle.id] ?? []).length}
                  </DescriptionListDescription>
                </DescriptionListGroup>
                <DescriptionListGroup>
                  <BundleLabels
                    key={bundle.id}
                    labels={bundle.labels ?? selectableLabels}
                    groups={groups}
                    excluded={
                      bundle.exclusions ??
                      splitLabels(bundle.draft?.excludedRuleLabels)
                    }
                    canEdit={canEdit}
                    direct={direct}
                    onSave={(labels, exclusions) => {
                      setBundles((current) =>
                        current.map((item) =>
                          item.id === bundle.id
                            ? { ...item, labels, exclusions }
                            : item
                        )
                      );
                      setNotice(
                        t(
                          direct
                            ? "discoverers.directLabelsSaved"
                            : "discoverers.labelsSaved"
                        )
                      );
                    }}
                  />
                </DescriptionListGroup>
              </DescriptionList>
            </CardBody>
          </Card>
          <Card>
            <CardBody>
              <Title headingLevel="h2">{t("discoverers.ruleSetsTitle")}</Title>
              <BundleRuleSets
                groups={groups}
                management={{
                  isEnabled: direct
                    ? (group) => !bundle.disabledRuleSetIds?.includes(group.id)
                    : undefined,
                  onToggle:
                    direct && canEdit
                      ? (group, enabled) => {
                          setBundles((current) =>
                            current.map((item) => {
                              if (item.id !== bundle.id) return item;
                              const disabled = new Set(item.disabledRuleSetIds);
                              if (enabled) disabled.delete(group.id);
                              else disabled.add(group.id);
                              return {
                                ...item,
                                disabledRuleSetIds: [...disabled],
                              };
                            })
                          );
                        }
                      : undefined,
                  lastSync: bundle.builtIn
                    ? undefined
                    : (bundle.lastSync ?? {}),
                  onSync: canEdit && !bundle.builtIn ? syncRuleSet : undefined,
                  onDelete:
                    canEdit && !bundle.builtIn
                      ? (group) => setDeletion({ group })
                      : undefined,
                }}
              />
            </CardBody>
          </Card>
        </>
      ) : (
        <Alert
          variant="danger"
          isInline
          title={t("discoverers.bundleNotFound")}
        />
      )}

      {confirmDeletion}
      {addRuleOpen && bundle && (
        <AddDiscoveryRuleModal
          used={[...sets.flatMap((set) => set.rules), ...customOptions].map(
            (rule) => rule.id
          )}
          onClose={() => setAddRuleOpen(false)}
          onSave={addCustomRule}
        />
      )}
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
      {!direct && wizardMode && (
        <RuleBundleWizard
          existingNames={bundles
            .filter((item) => item.id !== editingId)
            .map((item) => item.name)}
          catalog={catalog}
          hideSeededRuleSets={editingBundle?.id === "team-examples"}
          customRules={customOptions}
          supportedLabels={[
            ...new Set([...selectableLabels, ...(editingBundle?.labels ?? [])]),
          ]}
          currentCoverage={effectiveIds.size}
          getCoverage={proposedCoverage}
          initialBundle={
            editingBundle
              ? {
                  ...editingBundle.draft,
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
                  excludedRuleLabels: (
                    editingBundle.exclusions ??
                    splitLabels(editingBundle.draft?.excludedRuleLabels)
                  ).join(", "),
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
