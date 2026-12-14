import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useNavigate } from "react-router-dom";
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
  PageSection,
  Switch,
  Title,
} from "@patternfly/react-core";
import { Table, Tbody, Td, Th, Thead, Tr } from "@patternfly/react-table";

import { AdminPaths } from "@app/Paths";
import { useHasSomeScopes } from "@app/auth";
import { ConfirmDialog } from "@app/components/ConfirmDialog";

import { AddDiscoveryRuleModal } from "./AddDiscoveryRuleModal";
import { splitLabels } from "./DiscoveryLabelFields";
import { DiscoveryLabels } from "./DiscoveryLabels";
import {
  RuleSetsTable,
  type SetGroup,
  groupedRules,
  isGitRuleSet,
} from "./RuleSetsTable";
import {
  type CustomRule,
  seededCustomRules,
  selectableLabels,
  sets,
} from "./data";
import "./styles.css";

type DiscoveryProfile = {
  id: string;
  setIds: string[];
  ruleIds?: string[];
  customRuleIds?: string[];
  labels: string[];
  exclusions?: string[];
  references?: SetGroup[];
  lastSync?: Record<string, string>;
  disabledRuleSetIds?: string[];
  draft?: { excludedRuleLabels?: string };
};

const profileId = "technology";
// Keep the Direct Rules storage format so existing sessions retain their edits.
const profileKey = "discoverer-direct-config-v1";
const customRulesKey = "discoverer-direct-custom-rules-v1";
const enabledKey = "discoverer-direct-enabled-v1";
const standardRuleIds = sets.flatMap((set) => set.rules.map((rule) => rule.id));

const readState = <T,>(key: string, fallback: T): T => {
  try {
    const saved = window.sessionStorage.getItem(key);
    return saved ? (JSON.parse(saved) as T) : fallback;
  } catch {
    return fallback;
  }
};

export const Discoverers = () => {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const canEdit = useHasSomeScopes(["settings:put"]);
  const [profile, setProfile] = useState(
    () =>
      readState<DiscoveryProfile[]>(profileKey, []).find(
        (item) => item.id === profileId
      ) ?? {
        id: profileId,
        setIds: sets.map((set) => set.id),
        labels: selectableLabels,
      }
  );
  const [customRules, setCustomRules] = useState(
    () =>
      readState<Record<string, CustomRule[]>>(customRulesKey, {})[profileId] ??
      seededCustomRules
  );
  const [technologyEnabled, setTechnologyEnabled] = useState(() =>
    readState(enabledKey, true)
  );
  const [deletion, setDeletion] = useState<SetGroup | null>(null);
  const [addRuleOpen, setAddRuleOpen] = useState(false);
  const [notice, setNotice] = useState("");

  const isOverview = pathname.replace(/\/+$/, "") === AdminPaths.discoverers;
  const technologyDescription = t("discoverers.directTechnologyDescription");
  const selectedStandardRules = sets.flatMap((set) =>
    set.rules.filter(
      (rule) =>
        profile.ruleIds?.includes(rule.id) ?? profile.setIds.includes(set.id)
    )
  );
  const selectedCustomRules = customRules.filter(
    (rule) => profile.customRuleIds?.includes(rule.id) ?? true
  );
  const groupsById = new Map(
    (profile.references ?? []).map((group) => [group.id, group])
  );
  for (const group of groupedRules(
    selectedStandardRules,
    selectedCustomRules,
    t
  )) {
    groupsById.set(group.id, group);
  }
  const groups = [...groupsById.values()];
  const rules = [
    ...new Set(groups.flatMap((group) => group.rules.map((rule) => rule.id))),
  ];
  const disabledSets = new Set(profile.disabledRuleSetIds);
  const exclusions =
    profile.exclusions ?? splitLabels(profile.draft?.excludedRuleLabels);
  const effectiveCount = technologyEnabled
    ? new Set(
        groups
          .filter((group) => !disabledSets.has(group.id))
          .flatMap((group) =>
            group.rules
              .filter((rule) => {
                const labels = rule.labels.filter(
                  (label) => label !== "konveyor.io/include=always"
                );
                return (
                  !labels.some((label) => exclusions.includes(label)) &&
                  labels.some((label) => profile.labels.includes(label))
                );
              })
              .map((rule) => rule.id)
          )
      ).size
    : 0;

  useEffect(() => {
    window.sessionStorage.setItem(profileKey, JSON.stringify([profile]));
  }, [profile]);
  useEffect(() => {
    window.sessionStorage.setItem(
      customRulesKey,
      JSON.stringify({ [profileId]: customRules })
    );
  }, [customRules]);
  useEffect(() => {
    window.sessionStorage.setItem(
      enabledKey,
      JSON.stringify(technologyEnabled)
    );
  }, [technologyEnabled]);

  function addCustomRule(rules: CustomRule[], reference?: SetGroup) {
    setCustomRules((current) => [...current, ...rules]);
    setProfile((current) => ({
      ...current,
      customRuleIds: current.customRuleIds && [
        ...new Set([...current.customRuleIds, ...rules.map((rule) => rule.id)]),
      ],
      references: reference
        ? [
            ...(current.references ?? []).filter(
              (group) => group.id !== reference.id
            ),
            reference,
          ]
        : current.references,
    }));
    setAddRuleOpen(false);
    setNotice(t("discoverers.directRuleAdded"));
  }

  function toggleRuleSet(group: SetGroup, enabled: boolean) {
    setProfile((current) => {
      const disabled = new Set(current.disabledRuleSetIds);
      if (enabled) disabled.delete(group.id);
      else disabled.add(group.id);
      return { ...current, disabledRuleSetIds: [...disabled] };
    });
  }

  function syncRuleSet(group: SetGroup) {
    if (isGitRuleSet(group)) {
      const syncedAt = new Date().toISOString();
      setProfile((current) => ({
        ...current,
        lastSync: { ...current.lastSync, [group.id]: syncedAt },
      }));
    }
    setNotice(t("discoverers.mockSyncComplete", { name: group.name }));
  }

  function deleteRuleSet(group: SetGroup) {
    const removedIds = new Set(group.rules.map((rule) => rule.id));
    setProfile((current) => {
      const lastSync = { ...current.lastSync };
      delete lastSync[group.id];
      return {
        ...current,
        lastSync,
        setIds: current.setIds.filter((id) => id !== group.id),
        ruleIds: current.ruleIds?.filter((id) => !removedIds.has(id)),
        customRuleIds: current.customRuleIds?.filter(
          (id) => !removedIds.has(id)
        ),
        disabledRuleSetIds: current.disabledRuleSetIds?.filter(
          (id) => id !== group.id
        ),
        references: current.references?.filter(
          (entry) => entry.id !== group.id
        ),
      };
    });
    setCustomRules((current) =>
      current.filter((rule) => !removedIds.has(rule.id))
    );
    setDeletion(null);
  }

  return (
    <PageSection hasBodyWrapper={false} className="discovery-rules-page">
      {!isOverview && (
        <Breadcrumb>
          <BreadcrumbItem>
            <Link to={AdminPaths.discoverers}>
              {t("discoverers.navigationTitle")}
            </Link>
          </BreadcrumbItem>
          <BreadcrumbItem isActive>
            {t("discoverers.technologyDiscovery")}
          </BreadcrumbItem>
        </Breadcrumb>
      )}
      <div className="discovery-heading discovery-title-row">
        <Title headingLevel="h1">
          {t(
            isOverview
              ? "discoverers.navigationTitle"
              : "discoverers.technologyDiscovery"
          )}
        </Title>
        {!isOverview && canEdit && (
          <Button variant="secondary" onClick={() => setAddRuleOpen(true)}>
            {t("discoverers.addCustomRule")}
          </Button>
        )}
      </div>
      {!isOverview && <Content>{technologyDescription}</Content>}
      <Alert variant="info" isInline title={t("discoverers.prototypeTitle")}>
        {t("discoverers.prototypeBody")}
      </Alert>
      {notice && <Alert variant="success" isInline title={notice} />}

      {isOverview ? (
        <Card>
          <CardBody>
            <Table aria-label={t("discoverers.title")} variant="compact">
              <Thead>
                <Tr>
                  <Th width={20}>{t("discoverers.discoverer")}</Th>
                  <Th width={40}>{t("discoverers.description")}</Th>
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
                  <Td>
                    <Switch
                      hasCheckIcon
                      id="language-discovery-toggle"
                      label={t("discoverers.enabled")}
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
                  <Td>{effectiveCount}</Td>
                  <Td>
                    <Switch
                      hasCheckIcon
                      id="technology-discovery-toggle"
                      aria-label={t("discoverers.technologyDiscovery")}
                      isChecked={technologyEnabled}
                      label={t(
                        technologyEnabled
                          ? "discoverers.enabled"
                          : "discoverers.disabled"
                      )}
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
      ) : (
        <>
          <Card>
            <CardTitle>{t("discoverers.directDetails")}</CardTitle>
            <CardBody>
              <DescriptionList columnModifier={{ default: "1Col", md: "2Col" }}>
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
                    {rules.length}
                  </DescriptionListDescription>
                </DescriptionListGroup>
                <DescriptionListGroup>
                  <DiscoveryLabels
                    labels={profile.labels}
                    groups={groups}
                    excluded={exclusions}
                    canEdit={canEdit}
                    onSave={(labels, exclusions) => {
                      setProfile((current) => ({
                        ...current,
                        labels,
                        exclusions,
                      }));
                      setNotice(t("discoverers.directLabelsSaved"));
                    }}
                  />
                </DescriptionListGroup>
              </DescriptionList>
            </CardBody>
          </Card>
          <Card>
            <CardBody>
              <Title headingLevel="h2">{t("discoverers.ruleSetsTitle")}</Title>
              <RuleSetsTable
                groups={groups}
                management={{
                  isEnabled: (group) => !disabledSets.has(group.id),
                  onToggle: canEdit ? toggleRuleSet : undefined,
                  lastSync: profile.lastSync ?? {},
                  onSync: canEdit ? syncRuleSet : undefined,
                  onDelete: canEdit ? setDeletion : undefined,
                }}
              />
            </CardBody>
          </Card>
        </>
      )}
      {deletion && (
        <ConfirmDialog
          isOpen
          titleIconVariant="warning"
          title={t("discoverers.deleteRuleSet")}
          message={t("discoverers.removeFromDiscovery", {
            name: deletion.name,
          })}
          confirmBtnLabel={t("actions.delete")}
          confirmBtnVariant={ButtonVariant.danger}
          cancelBtnLabel={t("actions.cancel")}
          onCancel={() => setDeletion(null)}
          onClose={() => setDeletion(null)}
          onConfirm={() => deleteRuleSet(deletion)}
        />
      )}
      {addRuleOpen && (
        <AddDiscoveryRuleModal
          used={[...standardRuleIds, ...customRules.map((rule) => rule.id)]}
          onClose={() => setAddRuleOpen(false)}
          onSave={addCustomRule}
        />
      )}
    </PageSection>
  );
};

export default Discoverers;
