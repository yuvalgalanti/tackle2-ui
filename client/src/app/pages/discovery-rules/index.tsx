import { useEffect, useMemo, useState } from "react";
import { dump, load } from "js-yaml";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  Alert,
  Breadcrumb,
  BreadcrumbItem,
  Button,
  ButtonVariant,
  Card,
  CardBody,
  Checkbox,
  Content,
  FormSelect,
  FormSelectOption,
  Label,
  PageSection,
  SearchInput,
  Switch,
  TextArea,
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
  AddDiscoveryRuleModal,
  NewDiscoveryRule,
} from "./AddDiscoveryRuleModal";
import {
  CreateDiscoveryProfileWizard,
  NewDiscoveryProfile,
} from "./CreateDiscoveryProfileWizard";
import "./styles.css";

export type Rule = {
  id: string;
  description: string;
  labels: string[];
  method: string;
  condition: string;
  outcome: string;
  outcomeType: "Tag" | "Issue";
};
export type CustomRule = Rule & {
  source: "Git repository" | "Subversion repository" | "Uploaded YAML";
  repository?: string;
  branch?: string;
};
export type RuleSet = {
  id: string;
  name: string;
  description: string;
  language: string;
  source: "Seeded" | "Custom";
  labels: string[];
  rules: Rule[];
};
export type DiscoveryProfile = {
  id: string;
  name: string;
  description: string;
  setIds: string[];
  ruleIds?: string[];
  labels?: string[];
  source: "Seeded" | "Custom";
  draft?: NewDiscoveryProfile;
};

// Illustrative seeded content for a UI prototype. The Hub does not supply these definitions yet.
export const sets: RuleSet[] = [
  {
    id: "java-discovery",
    name: "Java discovery",
    description: "Identifies Java project files and common migration concerns.",
    language: "Java",
    source: "Seeded",
    labels: ["language=java", "discovery=language"],
    rules: [
      {
        id: "java-manifest",
        description: "Detect a manifest file",
        labels: ["konveyor.io/include=always", "discovery=language"],
        method: "File name",
        condition: "META-INF/MANIFEST.MF",
        outcome: "Manifest",
        outcomeType: "Tag",
      },
      {
        id: "java-source",
        description: "Identify Java source",
        labels: ["discovery=language"],
        method: "File extension",
        condition: "**/*.java",
        outcome: "Java Source",
        outcomeType: "Tag",
      },
      {
        id: "maven-xml",
        description: "Identify Maven XML",
        labels: ["discovery=technology"],
        method: "File name",
        condition: "pom.xml",
        outcome: "Maven XML",
        outcomeType: "Tag",
      },
      {
        id: "hardcoded-ip",
        description: "Find a hardcoded IP address",
        labels: ["discovery=technology"],
        method: "Content pattern",
        condition: "IPv4 address in source content",
        outcome: "Hardcoded IP address found. Review before migration.",
        outcomeType: "Issue",
      },
    ],
  },
  {
    id: "java-web",
    name: "Java web discovery",
    description: "Recognizes common Java web application descriptors.",
    language: "Java",
    source: "Seeded",
    labels: ["language=java", "discovery=technology"],
    rules: [
      {
        id: "web-xml",
        description: "Find a web deployment descriptor",
        labels: ["discovery=technology"],
        method: "File name",
        condition: "WEB-INF/web.xml",
        outcome: "Java Web",
        outcomeType: "Tag",
      },
      {
        id: "spring-config",
        description: "Find Spring configuration",
        labels: ["discovery=technology"],
        method: "File name",
        condition: "application.properties",
        outcome: "Spring",
        outcomeType: "Tag",
      },
    ],
  },
  {
    id: "team-rules",
    name: "Team discovery examples",
    description: "Example of a custom rule set; no Hub data is changed.",
    language: "Any",
    source: "Custom",
    labels: ["discovery=technology"],
    rules: [
      {
        id: "dockerfile",
        description: "Find a Dockerfile",
        labels: ["discovery=technology"],
        method: "File name",
        condition: "Dockerfile",
        outcome: "Containerized",
        outcomeType: "Tag",
      },
    ],
  },
];
export const profiles: DiscoveryProfile[] = [
  {
    id: "java-default",
    name: "Java discovery",
    description:
      "Default language and technology discovery for Java applications.",
    setIds: ["java-discovery", "java-web"],
    source: "Seeded",
  },
  {
    id: "team-examples",
    name: "Team discovery examples",
    description: "Custom rules grouped for review before use across the Hub.",
    setIds: ["team-rules"],
    source: "Custom",
  },
];
export const seededCustomRules: Record<string, CustomRule[]> = {
  "java-default": [
    {
      id: "internal-api-endpoint",
      description: "Find an internal API endpoint",
      labels: ["discovery=technology"],
      method: "Content pattern",
      condition: "Internal API URL in source content",
      outcome: "Internal API endpoint found. Review before migration.",
      outcomeType: "Issue",
      source: "Git repository",
      repository: "https://github.com/example-org/discovery-rules",
      branch: "main",
    },
  ],
};

export const selectableLabels = ["discovery=language", "discovery=technology"];
const technicalLabel = "konveyor.io/include=always";
const initialSets = ["java-discovery", "java-web"];
const initialLabels = [...selectableLabels];
const readPrototypeState = <T,>(key: string, fallback: T): T => {
  if (typeof window === "undefined") return fallback;
  try {
    const saved = window.sessionStorage.getItem(key);
    return saved ? (JSON.parse(saved) as T) : fallback;
  } catch {
    return fallback;
  }
};
const rulesForProfile = (profile: DiscoveryProfile) =>
  sets.flatMap((set) =>
    set.rules
      .filter((rule) =>
        profile.ruleIds?.length
          ? profile.ruleIds.includes(rule.id)
          : profile.setIds.includes(set.id)
      )
      .map((rule) => ({ set, rule }))
  );
const profileCoverage = (
  profile: DiscoveryProfile,
  customRules: Record<string, CustomRule[]>
) => {
  const labels = profile.labels ?? initialLabels;
  return [
    ...rulesForProfile(profile).map(({ rule }) => rule),
    ...(customRules[profile.id] ?? []),
  ].filter((rule) => rule.labels.some((label) => labels.includes(label)))
    .length;
};

export const ruleYaml = (rule: Rule) =>
  dump({
    id: rule.id,
    description: rule.description,
    labels: rule.labels,
    when: { method: rule.method, matches: rule.condition },
    then:
      rule.outcomeType === "Tag"
        ? { addTag: rule.outcome }
        : { issue: rule.outcome },
  });

const selectorYaml = (ruleSets: string[], labels: string[]) =>
  dump({ ruleSets, labels }, { lineWidth: -1 });

export const DiscoveryRules = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { profileId } = useParams<{ profileId: string }>();
  const [profileList, setProfileList] = useState<DiscoveryProfile[]>(() =>
    readPrototypeState("discovery-profiles", profiles)
  );
  const selectedProfile = profileList.find(
    (profile) => profile.id === profileId
  );
  const canEdit = useHasSomeScopes(["settings:put"]);
  const [savedSets, setSavedSets] = useState(initialSets);
  const [savedLabels, setSavedLabels] = useState(initialLabels);
  const [draftSets, setDraftSets] = useState(initialSets);
  const [draftLabels, setDraftLabels] = useState(initialLabels);
  const [view, setView] = useState<"browse" | "configure" | "review">("browse");
  const [selectedSet, setSelectedSet] = useState<RuleSet | null>(null);
  const [selectedRule, setSelectedRule] = useState<Rule | null>(null);
  const [customRules, setCustomRules] = useState<Record<string, CustomRule[]>>(
    () => readPrototypeState("discovery-custom-rules", seededCustomRules)
  );
  const [addRuleOpen, setAddRuleOpen] = useState(false);
  const [wizardMode, setWizardMode] = useState<"create" | "edit" | null>(null);
  const [editingProfileId, setEditingProfileId] = useState<string | null>(null);
  const [profileToDelete, setProfileToDelete] =
    useState<DiscoveryProfile | null>(null);
  const profileBeingEdited = profileList.find(
    (profile) => profile.id === editingProfileId
  );
  const [showYaml, setShowYaml] = useState(false);
  const [advanced, setAdvanced] = useState(false);
  const [yamlText, setYamlText] = useState(
    selectorYaml(initialSets, initialLabels)
  );
  const [yamlError, setYamlError] = useState("");
  const [search, setSearch] = useState("");
  const [source, setSource] = useState("all");
  const [notice, setNotice] = useState("");
  useEffect(() => {
    window.sessionStorage.setItem(
      "discovery-profiles",
      JSON.stringify(profileList)
    );
  }, [profileList]);
  useEffect(() => {
    window.sessionStorage.setItem(
      "discovery-custom-rules",
      JSON.stringify(customRules)
    );
  }, [customRules]);
  const availableCustomRules = useMemo(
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

  const ruleIncluded = (
    rule: Rule,
    setId: string,
    selectedSets: string[],
    selectedLabels: string[]
  ) =>
    selectedSets.includes(setId) &&
    rule.labels.some((label) => selectedLabels.includes(label));
  const coverage = (selectedSets: string[], selectedLabels: string[]) =>
    sets.reduce(
      (sum, set) =>
        sum +
        set.rules.filter((rule) =>
          ruleIncluded(rule, set.id, selectedSets, selectedLabels)
        ).length,
      0
    );
  const filteredSets = useMemo(
    () =>
      sets.filter(
        (set) =>
          `${set.name} ${set.description} ${set.labels.join(" ")}`
            .toLowerCase()
            .includes(search.toLowerCase()) &&
          (!selectedProfile || selectedProfile.setIds.includes(set.id)) &&
          (source === "all" || set.source === source)
      ),
    [search, source, selectedProfile]
  );
  const filteredProfiles = useMemo(
    () =>
      profileList.filter(
        (profile) =>
          `${profile.name} ${profile.description}`
            .toLowerCase()
            .includes(search.toLowerCase()) &&
          (source === "all" || profile.source === source)
      ),
    [profileList, search, source]
  );
  const createProfile = (values: NewDiscoveryProfile) => {
    const id = `profile-${Date.now()}`;
    const profile: DiscoveryProfile = {
      id,
      name: values.name.trim(),
      description: values.description.trim(),
      setIds: values.setIds,
      ruleIds: values.ruleIds,
      labels: values.labels,
      source: "Custom",
      draft: values,
    };
    const nextProfiles = [...profileList, profile];
    const nextCustomRules = {
      ...customRules,
      [id]: availableCustomRules.filter((rule) =>
        values.customRuleIds.includes(rule.id)
      ),
    };
    window.sessionStorage.setItem(
      "discovery-profiles",
      JSON.stringify(nextProfiles)
    );
    window.sessionStorage.setItem(
      "discovery-custom-rules",
      JSON.stringify(nextCustomRules)
    );
    setProfileList(nextProfiles);
    setCustomRules(nextCustomRules);
    setWizardMode(null);
    setNotice(t("discoveryRules.profileCreated"));
    navigate(`${AdminPaths.discoveryRules}/${id}`);
  };
  const updateProfile = (values: NewDiscoveryProfile) => {
    if (!profileBeingEdited) return;
    const updatedProfile: DiscoveryProfile = {
      ...profileBeingEdited,
      name: values.name.trim(),
      description: values.description.trim(),
      setIds: values.setIds,
      ruleIds: values.ruleIds,
      labels: values.labels,
      draft: values,
    };
    const nextProfiles = profileList.map((profile) =>
      profile.id === profileBeingEdited.id ? updatedProfile : profile
    );
    const nextCustomRules = {
      ...customRules,
      [profileBeingEdited.id]: availableCustomRules.filter((rule) =>
        values.customRuleIds.includes(rule.id)
      ),
    };
    window.sessionStorage.setItem(
      "discovery-profiles",
      JSON.stringify(nextProfiles)
    );
    window.sessionStorage.setItem(
      "discovery-custom-rules",
      JSON.stringify(nextCustomRules)
    );
    setProfileList(nextProfiles);
    setCustomRules(nextCustomRules);
    setWizardMode(null);
    setEditingProfileId(null);
    setNotice(t("discoveryRules.profileUpdated"));
  };
  const deleteProfile = () => {
    if (!profileToDelete) return;
    setProfileList((current) =>
      current.filter((profile) => profile.id !== profileToDelete.id)
    );
    setCustomRules((current) => {
      const next = { ...current };
      delete next[profileToDelete.id];
      return next;
    });
    setProfileToDelete(null);
    setNotice(t("discoveryRules.profileDeleted"));
  };
  const addCustomRule = (values: NewDiscoveryRule) => {
    if (!selectedProfile) return;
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
      [selectedProfile.id]: [...(current[selectedProfile.id] ?? []), rule],
    }));
    setNotice(t("discoveryRules.addedRule"));
  };
  const toggle = (
    value: string,
    values: string[],
    update: (next: string[]) => void
  ) =>
    update(
      values.includes(value)
        ? values.filter((item) => item !== value)
        : [...values, value]
    );
  const applyYaml = () => {
    try {
      const parsed = load(yamlText) as { ruleSets?: unknown; labels?: unknown };
      if (
        !parsed ||
        !Array.isArray(parsed.ruleSets) ||
        !Array.isArray(parsed.labels) ||
        parsed.ruleSets.some(
          (id) => typeof id !== "string" || !sets.some((set) => set.id === id)
        ) ||
        parsed.labels.some(
          (label) =>
            typeof label !== "string" || !selectableLabels.includes(label)
        )
      ) {
        throw new Error(t("discoveryRules.invalidYaml"));
      }
      setDraftSets(parsed.ruleSets as string[]);
      setDraftLabels(parsed.labels as string[]);
      setYamlError("");
    } catch (error) {
      setYamlError(
        error instanceof Error ? error.message : t("discoveryRules.invalidYaml")
      );
    }
  };

  return (
    <PageSection hasBodyWrapper={false} className="discovery-rules-page">
      {profileId && (
        <Breadcrumb>
          <BreadcrumbItem>
            <Link to={AdminPaths.discoveryRules}>
              {t("discoveryRules.title")}
            </Link>
          </BreadcrumbItem>
          <BreadcrumbItem isActive>
            {selectedProfile?.name ?? profileId}
          </BreadcrumbItem>
        </Breadcrumb>
      )}
      <div className="discovery-heading">
        <div>
          <Title headingLevel="h1">
            {selectedProfile?.name ?? t("discoveryRules.title")}
          </Title>
        </div>
        {view === "browse" && selectedProfile && !selectedSet && canEdit && (
          <Button
            onClick={() => {
              setEditingProfileId(selectedProfile.id);
              setWizardMode("edit");
            }}
          >
            {t("discoveryRules.editProfile")}
          </Button>
        )}
        {view === "browse" && !profileId && canEdit && (
          <Button onClick={() => setWizardMode("create")}>
            {t("discoveryRules.createNewProfile")}
          </Button>
        )}
        {view === "browse" && (
          <Switch
            id="discoverers-experience-switch-legacy"
            label={t("discoverers.newExperienceSwitch")}
            isChecked={false}
            onChange={() => navigate(AdminPaths.discoverers)}
          />
        )}
      </div>
      {profileId && (
        <Alert
          variant="info"
          isInline
          title={t("discoveryRules.prototypeTitle")}
        >
          {t("discoveryRules.prototypeBody")}
        </Alert>
      )}
      {notice && <Alert variant="success" isInline title={notice} />}

      {view === "browse" && (
        <>
          {selectedProfile && (
            <Card>
              <CardBody>
                <div className="discovery-summary">
                  <div>
                    <strong>
                      {profileCoverage(selectedProfile, customRules)}
                    </strong>
                    <span>{t("discoveryRules.effectiveRules")}</span>
                  </div>
                  <div>
                    <strong>{selectedProfile.setIds.length}</strong>
                    <span>{t("discoveryRules.selectedSets")}</span>
                  </div>
                  <div>
                    <strong>
                      {selectedProfile.labels?.length ?? savedLabels.length}
                    </strong>
                    <span>{t("discoveryRules.selectedLabels")}</span>
                  </div>
                </div>
                <Content>{t("discoveryRules.order")}</Content>
                <Content>{t("discoveryRules.futureRuns")}</Content>
                {!canEdit && (
                  <Alert
                    variant="info"
                    isInline
                    title={t("discoveryRules.readOnly")}
                  />
                )}
              </CardBody>
            </Card>
          )}
          {selectedProfile && selectedRule && selectedSet ? (
            <Card>
              <CardBody>
                <Button
                  variant="link"
                  onClick={() => {
                    setSelectedRule(null);
                    setShowYaml(false);
                  }}
                >
                  ← {selectedSet.name}
                </Button>
                <Title headingLevel="h2">{selectedRule.description}</Title>
                <dl className="discovery-details">
                  <dt>ID</dt>
                  <dd>{selectedRule.id}</dd>
                  <dt>{t("discoveryRules.matchingMethod")}</dt>
                  <dd>{selectedRule.method}</dd>
                  <dt>{t("discoveryRules.looksFor")}</dt>
                  <dd>{selectedRule.condition}</dd>
                  <dt>{t("discoveryRules.outcome")}</dt>
                  <dd>
                    {selectedRule.outcomeType}: {selectedRule.outcome}
                  </dd>
                  <dt>{t("discoveryRules.labels")}</dt>
                  <dd>
                    {selectedRule.labels.map((label) => (
                      <Label key={label}>{label}</Label>
                    ))}
                  </dd>
                  <dt>{t("discoveryRules.effectiveStatus")}</dt>
                  <dd>
                    {ruleIncluded(
                      selectedRule,
                      selectedSet.id,
                      savedSets,
                      savedLabels
                    )
                      ? t("discoveryRules.includedReason")
                      : t("discoveryRules.excludedReason")}
                  </dd>
                </dl>
                {selectedRule.labels.includes(technicalLabel) && (
                  <Alert
                    variant="info"
                    isInline
                    title={t("discoveryRules.technicalLabel")}
                  />
                )}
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
          ) : selectedProfile && selectedSet ? (
            <Card>
              <CardBody>
                <Button variant="link" onClick={() => setSelectedSet(null)}>
                  ← {selectedProfile?.name ?? t("discoveryRules.allProfiles")}
                </Button>
                <Title headingLevel="h2">{selectedSet.name}</Title>
                <Content>{selectedSet.description}</Content>
                <div className="discovery-labels">
                  {selectedSet.labels.map((label) => (
                    <Label key={label}>{label}</Label>
                  ))}
                </div>
                <Table
                  aria-label={t("discoveryRules.profileRules")}
                  variant="compact"
                >
                  <Thead>
                    <Tr>
                      <Th>ID</Th>
                      <Th>{t("discoveryRules.description")}</Th>
                      <Th>{t("discoveryRules.labels")}</Th>
                      <Th>{t("discoveryRules.matchingMethod")}</Th>
                      <Th>{t("discoveryRules.outcomeType")}</Th>
                      <Th>{t("discoveryRules.effectiveStatus")}</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {selectedSet.rules.map((rule) => (
                      <Tr key={rule.id}>
                        <Td>
                          <Button
                            variant="link"
                            onClick={() => setSelectedRule(rule)}
                          >
                            {rule.id}
                          </Button>
                        </Td>
                        <Td>{rule.description}</Td>
                        <Td>{rule.labels.join(", ")}</Td>
                        <Td>{rule.method}</Td>
                        <Td>{rule.outcomeType}</Td>
                        <Td>
                          {ruleIncluded(
                            rule,
                            selectedSet.id,
                            savedSets,
                            savedLabels
                          )
                            ? t("discoveryRules.included")
                            : t("discoveryRules.excluded")}
                        </Td>
                      </Tr>
                    ))}
                  </Tbody>
                </Table>
              </CardBody>
            </Card>
          ) : selectedProfile ? (
            <Card>
              <CardBody>
                <div className="discovery-heading">
                  <div>
                    <Content>{selectedProfile.description}</Content>
                  </div>
                  {canEdit && (
                    <Button onClick={() => setAddRuleOpen(true)}>
                      {t("discoveryRules.addRule")}
                    </Button>
                  )}
                </div>
                <Title headingLevel="h3">
                  {t("discoveryRules.profileRuleSets")}
                </Title>
                <Table
                  aria-label={t("discoveryRules.profileRuleSets")}
                  variant="compact"
                >
                  <Thead>
                    <Tr>
                      <Th>{t("discoveryRules.ruleSet")}</Th>
                      <Th>{t("discoveryRules.description")}</Th>
                      <Th>{t("discoveryRules.language")}</Th>
                      <Th>{t("discoveryRules.source")}</Th>
                      <Th>{t("discoveryRules.ruleCount")}</Th>
                      <Th>{t("discoveryRules.status")}</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {filteredSets.map((set) => (
                      <Tr key={set.id}>
                        <Td>
                          <Button
                            variant="link"
                            onClick={() => setSelectedSet(set)}
                          >
                            {set.name}
                          </Button>
                        </Td>
                        <Td>{set.description}</Td>
                        <Td>{set.language}</Td>
                        <Td>{set.source}</Td>
                        <Td>{set.rules.length}</Td>
                        <Td>
                          {savedSets.includes(set.id)
                            ? t("discoveryRules.selected")
                            : t("discoveryRules.notSelected")}
                        </Td>
                      </Tr>
                    ))}
                  </Tbody>
                </Table>
                <Title headingLevel="h3" className="discovery-section-title">
                  {t("discoveryRules.profileRules")}
                </Title>
                <Table
                  aria-label={t("discoveryRules.profileRules")}
                  variant="compact"
                >
                  <Thead>
                    <Tr>
                      <Th>ID</Th>
                      <Th>{t("discoveryRules.description")}</Th>
                      <Th>{t("discoveryRules.ruleSet")}</Th>
                      <Th>{t("discoveryRules.outcomeType")}</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {rulesForProfile(selectedProfile).map(({ set, rule }) => (
                      <Tr key={`${set.id}-${rule.id}`}>
                        <Td>
                          <Button
                            variant="link"
                            onClick={() => {
                              setSelectedSet(set);
                              setSelectedRule(rule);
                            }}
                          >
                            {rule.id}
                          </Button>
                        </Td>
                        <Td>{rule.description}</Td>
                        <Td>{set.name}</Td>
                        <Td>{rule.outcomeType}</Td>
                      </Tr>
                    ))}
                  </Tbody>
                </Table>
                <Title headingLevel="h3" className="discovery-section-title">
                  {t("discoveryRules.customRules")}
                </Title>
                <Table
                  aria-label={t("discoveryRules.customRules")}
                  variant="compact"
                >
                  <Thead>
                    <Tr>
                      <Th>ID</Th>
                      <Th>{t("discoveryRules.description")}</Th>
                      <Th>{t("discoveryRules.source")}</Th>
                      <Th>{t("discoveryRules.sourceRepository")}</Th>
                      <Th>{t("discoveryRules.branch")}</Th>
                      <Th>{t("discoveryRules.outcomeType")}</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {(customRules[selectedProfile.id] ?? []).map((rule) => (
                      <Tr key={rule.id}>
                        <Td>{rule.id}</Td>
                        <Td>{rule.description}</Td>
                        <Td>{rule.source}</Td>
                        <Td>{rule.repository ?? "—"}</Td>
                        <Td>{rule.branch || "—"}</Td>
                        <Td>{rule.outcomeType}</Td>
                      </Tr>
                    ))}
                  </Tbody>
                </Table>
                {(customRules[selectedProfile.id] ?? []).length === 0 && (
                  <Content>{t("discoveryRules.noCustomRules")}</Content>
                )}
                {selectedProfile.draft?.customRuleRepository && (
                  <Content>
                    {t("discoveryRules.advancedRepository")}:{" "}
                    {selectedProfile.draft.customRuleRepository}
                  </Content>
                )}
              </CardBody>
            </Card>
          ) : profileId ? (
            <Alert
              variant="danger"
              isInline
              title={t("discoveryRules.profileNotFound")}
            />
          ) : (
            <Card>
              <CardBody>
                <Toolbar>
                  <ToolbarContent>
                    <ToolbarItem>
                      <SearchInput
                        aria-label={t("discoveryRules.searchProfiles")}
                        placeholder={t("discoveryRules.searchProfiles")}
                        value={search}
                        onChange={(_, value) => setSearch(value)}
                        onClear={() => setSearch("")}
                      />
                    </ToolbarItem>
                    <ToolbarItem>
                      <FormSelect
                        className="discovery-source-filter"
                        aria-label={t("discoveryRules.source")}
                        value={source}
                        onChange={(_, value) => setSource(value)}
                      >
                        <FormSelectOption
                          value="all"
                          label={t("discoveryRules.allSources")}
                        />
                        <FormSelectOption
                          value="Seeded"
                          label={t("discoveryRules.seeded")}
                        />
                        <FormSelectOption
                          value="Custom"
                          label={t("discoveryRules.custom")}
                        />
                      </FormSelect>
                    </ToolbarItem>
                  </ToolbarContent>
                </Toolbar>
                <Table
                  aria-label={t("discoveryRules.profiles")}
                  variant="compact"
                >
                  <Thead>
                    <Tr>
                      <Th>{t("discoveryRules.profile")}</Th>
                      <Th>{t("discoveryRules.profileDescription")}</Th>
                      <Th>{t("discoveryRules.profileRuleSets")}</Th>
                      <Th>{t("discoveryRules.profileRules")}</Th>
                      <Th>{t("discoveryRules.profileCustomRules")}</Th>
                      <Th>{t("discoveryRules.profileStatus")}</Th>
                      {canEdit && (
                        <Th screenReaderText={t("actions.rowActions")} />
                      )}
                    </Tr>
                  </Thead>
                  <Tbody>
                    {filteredProfiles.map((profile) => (
                      <Tr key={profile.id}>
                        <Td>
                          <Button
                            variant="link"
                            onClick={() => {
                              setSelectedSet(null);
                              setSelectedRule(null);
                              setView("browse");
                              setSearch("");
                              setSource("all");
                              navigate(
                                `${AdminPaths.discoveryRules}/${profile.id}`
                              );
                            }}
                          >
                            {profile.name}
                          </Button>
                        </Td>
                        <Td>{profile.description}</Td>
                        <Td>{profile.setIds.length}</Td>
                        <Td>{rulesForProfile(profile).length}</Td>
                        <Td>{(customRules[profile.id] ?? []).length}</Td>
                        <Td>
                          {profile.setIds.some((id) => savedSets.includes(id))
                            ? t("discoveryRules.selected")
                            : t("discoveryRules.notSelected")}
                        </Td>
                        {canEdit && (
                          <Td isActionCell>
                            <ActionsColumn
                              items={[
                                {
                                  title: t("actions.edit"),
                                  onClick: () => {
                                    setEditingProfileId(profile.id);
                                    setWizardMode("edit");
                                  },
                                },
                                {
                                  title: t("actions.delete"),
                                  onClick: () => setProfileToDelete(profile),
                                  isDanger: true,
                                },
                              ]}
                            />
                          </Td>
                        )}
                      </Tr>
                    ))}
                  </Tbody>
                </Table>
                {filteredProfiles.length === 0 && (
                  <Content>{t("discoveryRules.noMatches")}</Content>
                )}
              </CardBody>
            </Card>
          )}
        </>
      )}

      {view === "configure" && (
        <Card>
          <CardBody>
            <Title headingLevel="h2">{t("discoveryRules.configure")}</Title>
            <Content>{t("discoveryRules.systemLevel")}</Content>
            <Title headingLevel="h3">{t("discoveryRules.selectSets")}</Title>
            {sets.map((set) => (
              <Checkbox
                className="discovery-choice"
                key={set.id}
                id={`discovery-set-${set.id}`}
                label={set.name}
                description={`${set.description} · ${set.rules.length} ${t("discoveryRules.rules")}`}
                isChecked={draftSets.includes(set.id)}
                onChange={() => toggle(set.id, draftSets, setDraftSets)}
              />
            ))}
            <Title headingLevel="h3">{t("discoveryRules.selectLabels")}</Title>
            {selectableLabels.map((label) => (
              <Checkbox
                className="discovery-choice"
                key={label}
                id={`discovery-label-${label}`}
                label={label}
                isChecked={draftLabels.includes(label)}
                onChange={() => toggle(label, draftLabels, setDraftLabels)}
              />
            ))}
            <Alert
              variant="info"
              isInline
              title={t("discoveryRules.technicalLabel")}
            />
            <div className="discovery-coverage">
              <strong>{coverage(draftSets, draftLabels)}</strong>{" "}
              {t("discoveryRules.effectiveRules")}{" "}
              <span>
                (
                {coverage(draftSets, draftLabels) -
                  coverage(savedSets, savedLabels) >=
                0
                  ? "+"
                  : ""}
                {coverage(draftSets, draftLabels) -
                  coverage(savedSets, savedLabels)}
                )
              </span>
            </div>
            <Button
              variant="link"
              onClick={() => {
                setAdvanced(!advanced);
                setYamlText(selectorYaml(draftSets, draftLabels));
              }}
            >
              {advanced
                ? t("discoveryRules.hideAdvanced")
                : t("discoveryRules.advanced")}
            </Button>
            {advanced && (
              <div className="discovery-editor">
                <label htmlFor="discovery-selector-yaml">
                  {t("discoveryRules.selectorYaml")}
                </label>
                <TextArea
                  id="discovery-selector-yaml"
                  value={yamlText}
                  onChange={(_, value) => setYamlText(value)}
                  rows={8}
                />
                <Button variant="secondary" onClick={applyYaml}>
                  {t("discoveryRules.applyYaml")}
                </Button>
                {yamlError && (
                  <Alert variant="danger" isInline title={yamlError} />
                )}
              </div>
            )}
            <div className="discovery-actions">
              <Button variant="primary" onClick={() => setView("review")}>
                {t("discoveryRules.reviewChanges")}
              </Button>
              <Button variant="link" onClick={() => setView("browse")}>
                {t("discoveryRules.cancel")}
              </Button>
            </div>
          </CardBody>
        </Card>
      )}

      {view === "review" && (
        <Card>
          <CardBody>
            <Title headingLevel="h2">{t("discoveryRules.reviewChanges")}</Title>
            <Content>{t("discoveryRules.futureRuns")}</Content>
            <div className="discovery-summary">
              <div>
                <strong>{coverage(savedSets, savedLabels)}</strong>
                <span>{t("discoveryRules.currentRules")}</span>
              </div>
              <div>
                <strong>→</strong>
              </div>
              <div>
                <strong>{coverage(draftSets, draftLabels)}</strong>
                <span>{t("discoveryRules.proposedRules")}</span>
              </div>
            </div>
            <Title headingLevel="h3">
              {t("discoveryRules.effectiveCoverage")}
            </Title>
            {sets.flatMap((set) =>
              set.rules.map((rule) => (
                <div className="discovery-coverage-row" key={rule.id}>
                  <strong>{rule.id}</strong>
                  <span>
                    {ruleIncluded(rule, set.id, draftSets, draftLabels)
                      ? t("discoveryRules.includedReason")
                      : !draftSets.includes(set.id)
                        ? t("discoveryRules.setExcludedReason")
                        : t("discoveryRules.labelExcludedReason")}
                  </span>
                </div>
              ))
            )}
            <pre className="discovery-yaml">
              {selectorYaml(draftSets, draftLabels)}
            </pre>
            <div className="discovery-actions">
              <Button
                variant="primary"
                onClick={() => {
                  setSavedSets([...draftSets]);
                  setSavedLabels([...draftLabels]);
                  setNotice(t("discoveryRules.savedLocally"));
                  setView("browse");
                }}
              >
                {t("discoveryRules.savePrototype")}
              </Button>
              <Button variant="secondary" onClick={() => setView("configure")}>
                {t("discoveryRules.back")}
              </Button>
            </div>
          </CardBody>
        </Card>
      )}
      <AddDiscoveryRuleModal
        isOpen={addRuleOpen}
        onClose={() => setAddRuleOpen(false)}
        onSave={addCustomRule}
      />
      <ConfirmDialog
        isOpen={profileToDelete !== null}
        titleIconVariant="warning"
        title={t("discoveryRules.deleteProfile")}
        message={
          profileToDelete && (
            <>
              {t("discoveryRules.deleteProfileMessage")}
              <br />
              <strong>{profileToDelete.name}</strong>
            </>
          )
        }
        confirmBtnLabel={t("actions.delete")}
        confirmBtnVariant={ButtonVariant.danger}
        cancelBtnLabel={t("actions.cancel")}
        onCancel={() => setProfileToDelete(null)}
        onClose={() => setProfileToDelete(null)}
        onConfirm={deleteProfile}
      />
      {wizardMode && (
        <CreateDiscoveryProfileWizard
          existingNames={profileList
            .filter(
              (profile) =>
                wizardMode !== "edit" || profile.id !== profileBeingEdited?.id
            )
            .map((profile) => profile.name)}
          ruleSets={sets.map((set) => ({
            id: set.id,
            name: set.name,
            description: set.description,
            detail: `${set.language} · ${set.rules.length} ${t("discoveryRules.rules")}`,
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
          customRules={availableCustomRules.map((rule) => ({
            id: rule.id,
            name: rule.id,
            description: rule.description,
            detail: rule.repository || rule.source,
          }))}
          supportedLabels={selectableLabels}
          initialProfile={
            wizardMode === "edit" && profileBeingEdited
              ? {
                  name: profileBeingEdited.name,
                  description: profileBeingEdited.description,
                  setIds: profileBeingEdited.setIds,
                  ruleIds: rulesForProfile(profileBeingEdited).map(
                    ({ rule }) => rule.id
                  ),
                  customRuleIds: (customRules[profileBeingEdited.id] ?? []).map(
                    (rule) => rule.id
                  ),
                  labels: profileBeingEdited.labels ?? initialLabels,
                  customRulesSource:
                    profileBeingEdited.draft?.customRulesSource ?? "manual",
                  customRuleYaml:
                    profileBeingEdited.draft?.customRuleYaml ?? "",
                  customRuleRepository:
                    profileBeingEdited.draft?.customRuleRepository ?? "",
                  customRuleBranch:
                    profileBeingEdited.draft?.customRuleBranch ?? "",
                  additionalTargetLabels:
                    profileBeingEdited.draft?.additionalTargetLabels ?? "",
                  additionalSourceLabels:
                    profileBeingEdited.draft?.additionalSourceLabels ?? "",
                  excludedRuleLabels:
                    profileBeingEdited.draft?.excludedRuleLabels ?? "",
                }
              : undefined
          }
          onClose={() => {
            setWizardMode(null);
            setEditingProfileId(null);
          }}
          onSave={wizardMode === "edit" ? updateProfile : createProfile}
        />
      )}
    </PageSection>
  );
};

export default DiscoveryRules;
