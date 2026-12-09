import { dump } from "js-yaml";

import type { NewRuleBundle } from "./RuleBundleWizard";

export type Rule = {
  id: string;
  description: string;
  labels: string[];
  definition?: object;
  method: string;
  condition: string;
  outcome: string;
  outcomeType: "Tag" | "Issue";
};
export type CustomRule = Rule & {
  fileName?: string;
  sourceName?: string;
  sourceDescription?: string;
  owner?: string;
  source: "Git repository" | "Subversion repository" | "Uploaded YAML";
  repository?: string;
  branch?: string;
  lastSyncedAt?: string;
};
export type RuleSet = {
  id: string;
  name: string;
  description: string;
  language: string;
  repository?: string;
  source: "Seeded" | "Custom";
  labels: string[];
  rules: Rule[];
};
export type DiscoveryBundleSeed = {
  id: string;
  name: string;
  description: string;
  setIds: string[];
  ruleIds?: string[];
  labels?: string[];
  source: "Seeded" | "Custom";
  draft?: NewRuleBundle;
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
    repository: "https://github.com/example-org/team-discovery-rules",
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
export const seedBundles: DiscoveryBundleSeed[] = [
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
  "team-examples": [
    {
      id: "uploaded-debug-logging",
      description: "Find debug logging configuration",
      labels: ["discovery=technology"],
      method: "Content pattern",
      condition: "logging.level.root=DEBUG",
      outcome: "Review debug logging before migration.",
      outcomeType: "Issue",
      source: "Uploaded YAML",
      owner: "Yuval Galanti",
    },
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
      lastSyncedAt: "2026-11-17T10:00:00Z",
      branch: "main",
    },
  ],
};

export const selectableLabels = ["discovery=language", "discovery=technology"];
export const ruleYaml = (rule: Rule) =>
  dump(
    rule.definition ?? {
      id: rule.id,
      description: rule.description,
      labels: rule.labels,
      when: { method: rule.method, matches: rule.condition },
      then:
        rule.outcomeType === "Tag"
          ? { addTag: rule.outcome }
          : { issue: rule.outcome },
    }
  );
