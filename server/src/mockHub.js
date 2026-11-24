// Self-contained Hub preview data. Enabled only with MOCK=full; no requests in
// this mode reach a real Hub. The collections share IDs so detail views and
// cross-page references remain coherent.
const ref = (id, name) => ({ id, name });
const now = "2026-11-17T09:00:00Z";

const businessServices = [
  { id: 1, name: "Customer services", description: "Customer-facing systems" },
  { id: 2, name: "Finance operations", description: "Billing and reporting" },
];
const jobFunctions = [
  { id: 1, name: "Application owner" },
  { id: 2, name: "Enterprise architect" },
];
const stakeholderGroups = [
  { id: 1, name: "Migration team", description: "Delivery and architecture" },
  { id: 2, name: "Business owners", description: "Application stakeholders" },
];
const stakeholders = [
  {
    id: 1,
    name: "Alex Morgan",
    email: "alex.morgan@example.com",
    jobFunction: ref(1, "Application owner"),
    stakeholderGroups: [ref(2, "Business owners")],
    businessServices: [ref(1, "Customer services")],
  },
  {
    id: 2,
    name: "Sam Rivera",
    email: "sam.rivera@example.com",
    jobFunction: ref(2, "Enterprise architect"),
    stakeholderGroups: [ref(1, "Migration team")],
  },
];
const tagCategories = [
  { id: 1, name: "Language", colour: "#0066cc" },
  { id: 2, name: "Technology", colour: "#6a6e73" },
];
const tags = [
  { id: 1, name: "Java Source", category: ref(1, "Language") },
  { id: 2, name: "Maven XML", category: ref(2, "Technology") },
  { id: 3, name: "Manifest", category: ref(2, "Technology") },
];
tagCategories[0].tags = [tags[0]];
tagCategories[1].tags = tags.slice(1);

const reviews = [
  {
    id: 1,
    proposedAction: "replatform",
    effortEstimate: "medium",
    businessCriticality: 8,
    workPriority: 7,
    comments: "Move to a supported runtime.",
    application: ref(1, "Customer portal"),
  },
  {
    id: 2,
    proposedAction: "retain",
    effortEstimate: "small",
    businessCriticality: 5,
    workPriority: 3,
    comments: "Review after the first wave.",
    application: ref(2, "Order service"),
  },
];
const applications = [
  {
    id: 1,
    name: "Customer portal",
    description: "Java web front end for customer accounts",
    repository: {
      kind: "git",
      url: "https://github.com/konveyor/example-applications",
      branch: "main",
    },
    businessService: ref(1, "Customer services"),
    owner: ref(1, "Alex Morgan"),
    contributors: [ref(2, "Sam Rivera")],
    tags: [tags[0], tags[1], tags[2]],
    review: ref(1, "Review 1"),
    migrationWave: ref(1, "Wave 1"),
    assessments: [ref(1, "Customer portal assessment")],
    assessed: true,
    risk: "yellow",
    confidence: 82,
    effort: 4,
  },
  {
    id: 2,
    name: "Order service",
    description: "Order processing API",
    businessService: ref(1, "Customer services"),
    owner: ref(1, "Alex Morgan"),
    tags: [tags[0], tags[1]],
    review: ref(2, "Review 2"),
    migrationWave: ref(1, "Wave 1"),
    assessed: false,
    risk: "unknown",
  },
  {
    id: 3,
    name: "Billing batch",
    description: "Nightly finance reconciliation",
    businessService: ref(2, "Finance operations"),
    tags: [tags[0]],
    migrationWave: null,
    assessed: false,
    risk: "unassessed",
  },
];
const archetypes = [
  {
    id: 1,
    name: "Java services",
    description: "Applications with Java source",
    comments: "Shared assessment criteria",
    tags: [tags[0]],
    criteria: [tags[0]],
    applications: [ref(1, "Customer portal"), ref(2, "Order service")],
    stakeholders: [ref(2, "Sam Rivera")],
    assessed: false,
    risk: "unknown",
    profiles: [],
  },
];
const questionnaires = [
  {
    id: 1,
    name: "Application assessment",
    description: "Modernization readiness",
    revision: 1,
    questions: 1,
    rating: "Risk",
    required: true,
    builtin: true,
    thresholds: { green: 0, yellow: 25, red: 70 },
    riskMessages: {
      green: "Low risk",
      yellow: "Review needed",
      red: "High risk",
      unknown: "Not assessed",
    },
    sections: [
      {
        name: "Architecture",
        order: 1,
        questions: [
          {
            text: "Is the application actively maintained?",
            order: 1,
            answers: [
              { text: "Yes", order: 1, risk: "green" },
              { text: "No", order: 2, risk: "red" },
            ],
          },
        ],
      },
    ],
  },
];
const assessments = [
  {
    id: 1,
    name: "Customer portal assessment",
    description: "Initial assessment",
    application: ref(1, "Customer portal"),
    questionnaire: ref(1, "Application assessment"),
    status: "complete",
    risk: "yellow",
    confidence: 82,
    stakeholders: [ref(1, "Alex Morgan")],
    sections: questionnaires[0].sections,
    thresholds: questionnaires[0].thresholds,
    riskMessages: questionnaires[0].riskMessages,
  },
];
const migrationWaves = [
  {
    id: 1,
    name: "Wave 1",
    startDate: "2026-12-01",
    endDate: "2027-02-28",
    applications: [ref(1, "Customer portal"), ref(2, "Order service")],
    stakeholders: [ref(1, "Alex Morgan")],
    stakeholderGroups: [ref(1, "Migration team")],
  },
];
const dependencies = [
  { id: 1, from: ref(1, "Customer portal"), to: ref(2, "Order service") },
];
const targets = [
  {
    id: 1,
    name: "Quarkus",
    description: "Modern Java runtime",
    provider: "Java",
    choice: true,
    custom: true,
    labels: [{ name: "quarkus", label: "konveyor.io/target=quarkus" }],
    ruleset: { id: 1, name: "Quarkus", rules: [] },
  },
  {
    id: 2,
    name: "OpenShift",
    description: "Container platform",
    provider: "Java",
    choice: true,
    custom: true,
    labels: [{ name: "openshift", label: "konveyor.io/target=openshift" }],
    ruleset: { id: 2, name: "OpenShift", rules: [] },
  },
];
const analysisProfiles = [
  {
    id: 1,
    name: "Java modernization",
    description: "Analyze Java applications for OpenShift",
    mode: { withDeps: true },
    scope: { withKnownLibs: false, packages: { included: [], excluded: [] } },
    rules: {
      labels: { included: ["konveyor.io/target=openshift"], excluded: [] },
      targets: [ref(2, "OpenShift")],
    },
  },
];
const identities = [
  {
    id: 1,
    kind: "source",
    name: "Example source credential",
    description: "Prototype credential without a secret",
    user: "demo",
    default: false,
    createTime: now,
  },
];
const proxies = [
  {
    id: 1,
    host: "proxy.example.com",
    kind: "https",
    port: 443,
    excluded: ["localhost"],
    enabled: false,
    createTime: now,
  },
];
const trackers = [
  {
    id: 1,
    name: "Example Jira",
    url: "https://jira.example.com",
    kind: "jira-cloud",
    connected: false,
    message: "Example configuration",
    insecure: false,
  },
];
const platforms = [
  {
    id: 1,
    kind: "git",
    name: "Example source platform",
    url: "https://github.com/konveyor",
    applications: [ref(1, "Customer portal")],
    discoverApplicationsState: "Succeeded",
  },
];
const generators = [
  {
    id: 1,
    kind: "helm",
    name: "Helm chart",
    description: "Generate deployment manifests",
    profiles: [],
    repository: {
      kind: "git",
      url: "https://github.com/konveyor/example-applications",
    },
  },
];
const schemaDefinition = {
  type: "object",
  properties: {},
  additionalProperties: true,
};
const schemas = [
  {
    name: "platform-git-coordinates",
    domain: "platform",
    variant: "git",
    subject: "coordinates",
    versions: [{ id: 1, definition: schemaDefinition }],
  },
];
const roles = [
  {
    id: 1,
    name: "Administrator",
    scopes: ["applications:get", "settings:put", "users:get"],
    createUser: "demo",
    updateUser: "demo",
    createTime: now,
  },
];
const users = [
  {
    id: 1,
    subject: "demo",
    login: "demo",
    name: "Demo administrator",
    password: "********",
    email: "demo@example.com",
    roles: [ref(1, "Administrator")],
    tokens: [],
    createUser: "demo",
    updateUser: "demo",
    createTime: now,
  },
];
const scopes = [
  "applications:get",
  "applications:post",
  "rulesets:get",
  "settings:get",
  "settings:put",
  "users:get",
  "users:put",
  "tasks:get",
].map((name) => ({
  name,
  resource: name.split(":")[0],
  verb: name.split(":")[1],
}));
const tasks = [
  {
    id: 1,
    name: "Analyze Customer portal",
    kind: "analyzer",
    addon: "analyzer",
    state: "Succeeded",
    application: ref(1, "Customer portal"),
    createUser: "demo",
    createTime: now,
    started: now,
    terminated: now,
    data: { profile: ref(1, "Java modernization") },
    events: [],
    errors: [],
    activity: [],
    attached: [],
  },
  {
    id: 2,
    name: "Discover Order service",
    kind: "discovery",
    addon: "discovery",
    state: "Succeeded",
    application: ref(2, "Order service"),
    createUser: "demo",
    createTime: now,
    started: now,
    terminated: now,
    data: {},
    events: [],
    errors: [],
    activity: [],
    attached: [],
  },
];
const insights = [
  {
    id: 1,
    analysis: 1,
    ruleset: "java-discovery",
    rule: "hardcoded-ip",
    name: "Hardcoded IP address",
    description: "A source file contains an IP address",
    category: "cloud-readiness",
    effort: 3,
    labels: ["konveyor.io/target=openshift"],
    incidents: [
      {
        id: 1,
        insight: 1,
        file: "src/main/java/Config.java",
        line: 18,
        message: "Review hardcoded address",
        codeSnip: 'private String host = "10.0.0.1";',
        facts: {},
      },
    ],
    links: [],
    facts: {},
  },
  {
    id: 2,
    analysis: 1,
    ruleset: "java-discovery",
    rule: "java-source",
    name: "Java source detected",
    description: "Java source files are present",
    category: "discovery",
    effort: 0,
    labels: ["discovery=language"],
    incidents: [
      {
        id: 2,
        insight: 2,
        file: "src/main/java/App.java",
        line: 1,
        message: "Java source detected",
        codeSnip: "class App {}",
        facts: {},
      },
    ],
    links: [],
    facts: {},
  },
];
const importSummaries = [
  {
    id: 1,
    filename: "applications.csv",
    createUser: "demo",
    importTime: now,
    validCount: 3,
    invalidCount: 0,
    importStatus: "Completed",
  },
];
const tickets = [
  {
    id: 1,
    application: ref(1, "Customer portal"),
    tracker: ref(1, "Example Jira"),
    kind: "Task",
    parent: "",
    status: "New",
    reference: "DEMO-1",
    link: "https://jira.example.com/browse/DEMO-1",
  },
];
const taskgroups = [
  {
    id: 1,
    name: "Java modernization analysis",
    kind: "analyzer",
    addon: "analyzer",
    state: "Succeeded",
    data: {
      profile: ref(1, "Java modernization"),
      tagger: { enabled: true },
      verbosity: 0,
    },
    tasks: [
      {
        name: "Analyze Customer portal",
        application: ref(1, "Customer portal"),
      },
    ],
  },
];
const tokens = [
  {
    id: 1,
    kind: "api-key",
    subject: "demo",
    scopes: ["applications:get", "tasks:get"],
    issued: now,
    expiration: "2027-11-17T09:00:00Z",
    user: ref(1, "Demo administrator"),
    createUser: "demo",
    updateUser: "demo",
    createTime: now,
  },
];
const collections = {
  applications,
  archetypes,
  assessments,
  questionnaires,
  reviews,
  businessservices: businessServices,
  jobfunctions: jobFunctions,
  stakeholdergroups: stakeholderGroups,
  stakeholders,
  tagcategories: tagCategories,
  tags,
  migrationwaves: migrationWaves,
  dependencies,
  targets,
  "analysis/profiles": analysisProfiles,
  identities,
  proxies,
  trackers,
  platforms,
  generators,
  schemas,
  roles,
  users,
  tasks,
  imports: [
    { "Application Name": "Customer portal", errorMessage: "", isValid: true },
  ],
  importsummaries: importSummaries,
  tickets,
  taskgroups,
  "auth/tokens": tokens,
  "auth/scopes": scopes,
};
const settings = {
  "git.insecure.enabled": false,
  "mvn.dependencies.update.forced": false,
  "mvn.insecure.enabled": false,
  "download.html.enabled": true,
  "svn.insecure.enabled": false,
  "ui.target.order": [1, 2],
};

const send = (res, value, status = 200) => {
  if (Array.isArray(value)) res.set("x-total", String(value.length));
  return res.status(status).json(value);
};

export function mockHub(req, res) {
  const path = req.path.replace(/^\/+|\/+$/g, "");
  const segments = path.split("/");
  const method = req.method;

  if (path === "auth/self")
    return send(res, {
      user: users[0],
      scopes: scopes.map((scope) => scope.name),
    });
  if (/^auth\/tokens\/\d+\/revoke$/.test(path) && method === "POST") {
    const tokenIndex = tokens.findIndex(
      (token) => token.id === Number(segments[2])
    );
    if (tokenIndex >= 0) tokens.splice(tokenIndex, 1);
    return res.sendStatus(204);
  }
  if (path === "cache/m2")
    return send(res, {
      path: "/tmp/cache",
      capacity: "10 GiB",
      used: "2 GiB",
      exists: true,
    });
  if (path === "tasks/report/dashboard")
    return send(
      res,
      tasks.map(
        ({
          id,
          name,
          kind,
          addon,
          state,
          application,
          createUser,
          createTime,
          started,
          terminated,
          errors,
        }) => ({
          id,
          name,
          kind,
          addon,
          state,
          application,
          createUser,
          updateUser: createUser,
          createTime,
          started,
          terminated,
          errors: errors.length,
        })
      )
    );
  if (path === "tasks/report/queue")
    return send(res, {
      total: 2,
      ready: 0,
      postponed: 0,
      pending: 0,
      running: 0,
    });
  if (path.startsWith("analyses/report/")) {
    if (path === "analyses/report/dependencies")
      return send(res, [
        {
          provider: "java",
          name: "org.apache.commons:commons-lang3",
          labels: ["language=java"],
          applications: 1,
        },
      ]);
    if (path === "analyses/report/dependencies/applications")
      return send(res, [
        {
          id: 1,
          name: "Customer portal",
          description: applications[0].description,
          businessService: "Customer services",
          dependency: {
            id: 1,
            provider: "java",
            name: "commons-lang3",
            version: "3.12.0",
            sha: "",
            indirect: false,
            labels: ["language=java"],
          },
        },
      ]);
    if (path === "analyses/report/rules")
      return send(
        res,
        insights
          .filter((item) =>
            req.query.filter === "effort=0"
              ? item.effort === 0
              : item.effort > 0
          )
          .map(
            ({
              ruleset,
              rule,
              name,
              description,
              category,
              effort,
              labels,
              links,
            }) => ({
              ruleset,
              rule,
              name,
              description,
              category,
              effort,
              labels,
              links,
              applications: 1,
            })
          )
      );
    if (/^analyses\/report\/applications\/\d+\/insights$/.test(path))
      return send(
        res,
        insights
          .filter((item) =>
            req.query.filter === "effort=0"
              ? item.effort === 0
              : item.effort > 0
          )
          .map(
            ({
              id,
              ruleset,
              rule,
              name,
              description,
              category,
              effort,
              labels,
              links,
            }) => ({
              id,
              ruleset,
              rule,
              name,
              description,
              category,
              effort,
              labels,
              links,
              files: 1,
            })
          )
      );
    if (path === "analyses/report/insights/applications")
      return send(
        res,
        insights
          .filter((item) =>
            req.query.filter === "effort=0"
              ? item.effort === 0
              : item.effort > 0
          )
          .map((item) => ({
            id: 1,
            name: "Customer portal",
            description: applications[0].description,
            businessService: "Customer services",
            effort: item.effort,
            incidents: 1,
            files: 1,
            insight: {
              id: item.id,
              name: item.name,
              description: item.description,
              ruleset: item.ruleset,
              rule: item.rule,
            },
          }))
      );
    if (/^analyses\/report\/insights\/\d+\/files$/.test(path))
      return send(res, [
        {
          insightId: Number(segments[3]),
          file: "src/main/java/Config.java",
          incidents: 1,
          effort: 3,
        },
      ]);
  }
  if (path.startsWith("analyses/insights/")) {
    const insight = insights.find((item) => item.id === Number(segments[2]));
    if (!insight) return send(res, { message: "Not found" }, 404);
    return send(res, segments[3] === "incidents" ? insight.incidents : insight);
  }
  if (/^(applications|archetypes)\/\d+\/assessments$/.test(path))
    return send(
      res,
      assessments.filter(
        (item) =>
          item[segments[0] === "applications" ? "application" : "archetype"]
            ?.id === Number(segments[1])
      )
    );
  if (/^applications\/\d+\/facts$/.test(path))
    return send(res, { language: "Java", buildTool: "Maven" });
  if (/^applications\/\d+\/manifest$/.test(path))
    return send(res, {
      id: 1,
      application: ref(1, "Customer portal"),
      content: { language: "Java", framework: "Spring" },
      secret: {},
    });
  if (path.startsWith("schema/jsd/"))
    return send(res, {
      name: segments.slice(2).join("-"),
      definition: schemaDefinition,
    });
  if (/^trackers\/\d+\/projects/.test(path))
    return send(
      res,
      segments.length > 3
        ? [{ id: "Task", name: "Task" }]
        : [{ id: "DEMO", name: "Demo project" }]
    );
  if (path === "importsummaries/download")
    return res
      .type("text/csv")
      .send(
        "Application Name\nCustomer portal\nOrder service\nBilling batch\n"
      );
  if (path.startsWith("settings/")) {
    const key = path.slice("settings/".length);
    if (!(key in settings)) return send(res, { message: "Not found" }, 404);
    if (method === "PUT") {
      settings[key] = req.body;
      return res.sendStatus(204);
    }
    return send(res, settings[key]);
  }
  if (path.startsWith("files/"))
    return res
      .type(
        req.headers.accept === "application/x-yaml" ? "text/yaml" : "text/plain"
      )
      .send("# Example file\n");

  const collectionKey = Object.keys(collections)
    .sort((a, b) => b.length - a.length)
    .find((key) => path === key || path.startsWith(`${key}/`));
  if (!collectionKey)
    return send(res, { message: `No mock for /hub/${path}` }, 404);
  const collection = collections[collectionKey];
  const rest = path.slice(collectionKey.length).replace(/^\//, "");
  const id = rest.split("/")[0];
  const index = collection.findIndex(
    (item) => String(item.id ?? item.name) === id
  );

  if (method === "GET") {
    if (!rest) {
      let items = collection;
      if (collectionKey === "dependencies")
        items = collection.filter(
          (item) =>
            (!req.query["from.id"] ||
              String(item.from.id) === String(req.query["from.id"])) &&
            (!req.query["to.id"] ||
              String(item.to.id) === String(req.query["to.id"]))
        );
      if (collectionKey === "imports" && req.query.isValid === "false")
        items = [];
      return send(res, items);
    }
    if (index < 0) return send(res, { message: "Not found" }, 404);
    return send(res, collection[index]);
  }
  if (method === "POST") {
    const item = {
      ...req.body,
      id: Math.max(0, ...collection.map((entry) => Number(entry.id) || 0)) + 1,
    };
    collection.push(item);
    return send(res, item, 201);
  }
  if (method === "PUT" || method === "PATCH") {
    if (index >= 0) collection[index] = { ...collection[index], ...req.body };
    return res.sendStatus(204);
  }
  if (method === "DELETE") {
    if (index >= 0) collection.splice(index, 1);
    return res.sendStatus(204);
  }
  return res.sendStatus(204);
}
