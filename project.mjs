// Everything about Apache OpenDAL that the build needs to know; the build
// itself (scripts/) knows nothing of OpenDAL beyond this file.

export default {
  name: "Apache OpenDAL",
  short: "OpenDAL",
  owner: "apache",
  repo: "opendal",
  github: "https://github.com/apache/opendal",
  website: "https://opendal.apache.org",

  // where these cards live, and how anyone can ask for theirs to be taken down
  cards: "https://github.com/mattheliu/opendal-contributor-cards",
  removal: "https://github.com/mattheliu/opendal-contributor-cards/issues/new?title=Please+remove+my+card&body=GitHub+login%3A+",
  // people who asked not to have a card (GitHub logins, or the card id for
  // someone without an account). They are left out entirely; everyone else
  // keeps their number, so links to existing cards never change.
  exclude: [],

  // "community": an unofficial page. It names the project in plain type,
  // never shows its logo, says it is unofficial, and links to the official
  // site instead of copying its navigation. "official": as part of
  // opendal.apache.org, with the PMC's blessing; logo and full navigation.
  // ASF policy: https://www.apache.org/foundation/marks/
  mode: process.env.CARDS_MODE === "official" ? "official" : "community",

  // final releases of the core line; release candidates and previews are not
  // releases, and nor is a tag cut long after the version that follows it
  // (v0.48.3 was tagged on main in 2025)
  releaseTag: /^v\d+\.\d+\.\d+$/,

  // commit authors that are not people
  bots: /(\[bot\]$|^dependabot|^github-actions|^renovate|^copilot|^claude$|^devin-ai|^cursoragent|^codex)/i,
  junkName: /^(root|admin|ubuntu|user|unknown|od-[\w-]+-\d{6})$/i,
  junkEmail: /(example\.com|opendal\.apache\.org|slock\.local|noreply@anthropic|\[bot\]|bot@)/i,

  // the parts of OpenDAL a change lands in, read from its conventional-commit
  // scope, in the order they are shown; and what each makes its author
  areas: [
    { key: "service", label: "Services", role: "Storage Cartographer" },
    { key: "binding", label: "Bindings", role: "Polyglot Binder" },
    { key: "core", label: "Core", role: "Core Machinist" },
    { key: "layer", label: "Layers", role: "Layer Weaver" },
    { key: "integration", label: "Integrations", role: "Bridge Builder" },
    { key: "docs", label: "Docs", role: "Lorekeeper" },
    { key: "infra", label: "Tooling", role: "Toolsmith" },
  ],
  // someone whose changes spread across four or more areas, none dominant
  polymath: "All-Layer Polymath",
  // contributions that are not code; the title when most of what someone did
  // was one of these
  kinds: [
    { key: "review", label: "Reviews", role: "Reviewer" },
    { key: "issue", label: "Issues", role: "Pathfinder" },
    { key: "discussion", label: "Discussions", role: "Guide" },
  ],

  area(type, scope, subject) {
    const t = (type || "").toLowerCase();
    const s = (scope || "").toLowerCase().split(/[,\s]+/)[0] || "";
    if (/^services?(\/|$)/.test(s)) return "service";
    if (/^bindings?(\/|$)/.test(s) || BINDINGS.has(s)) return "binding";
    if (LAYERS.test(s)) return "layer";
    if (INTEGRATIONS.test(s)) return "integration";
    if (DOCS.test(s) || ["docs", "doc", "website", "rfc"].includes(t)) return "docs";
    if (INFRA.test(s) || ["ci", "build", "chore", "test", "tests", "deps", "benches", "bench", "release", "style"].includes(t)) return "infra";
    if (CORE.test(s)) return "core";
    if (s && !s.includes("/")) return "service"; // a bare service name: s3, gcs, hdfs ...
    if (!s && /\b(service|backend|storage support|support for)\b/i.test(subject)) return "service";
    return "core";
  },

  // where in OpenDAL a scope points, for the summits on a card:
  // "services/s3" -> "s3", "bindings/python" -> "python"
  place(scope) {
    if (!scope) return null;
    const s = scope.toLowerCase().split(/[,\s]+/)[0];
    const m = s.match(/^(?:services?|bindings?|layers?|integrations?|bin)\/([\w.-]+)/);
    if (m) return m[1];
    if (GENERIC.test(s)) return null;
    return s.includes("/") ? s.split("/").pop() : s;
  },

  copy: {
    title: "One Layer,",
    accent: "Many Hands.",
    lede: "Everyone who has landed a change, reviewed a pull request, filed an issue or answered a question in OpenDAL, numbered in the order they first showed up. Each card is cut from its owner's work: summits named after the services and bindings they shaped, and a stripe with a bar for every release they are in.",
    contribute: "https://github.com/apache/opendal/blob/main/CONTRIBUTING.md",
  },
};

const BINDINGS = new Set("python nodejs java go c cpp dotnet ruby php haskell lua ocaml swift zig dart d kotlin".split(" "));
const INTEGRATIONS = /^(integrations?|bin|oli|oay|ofs|ovfs|object_store|object-store|unftp-sbe|dav-server|fuse|parquet|spring|cloud_filter|cloudfilter|virtiofs|fuse3|compat)\b/;
const LAYERS = /^(layers?|observability|metrics|tracing|retry|logging|prometheus|otel|opentelemetry|timeout|concurrent_limit|blocking|chaos|throttle|madsim|minitrace|fastrace|await_tree|async_backtrace|dtrace|capability_check|mime_guess|hotpath)\b/;
const CORE = /^(core|raw|types|io_util|http_util|ops|operator|capability|reader|writer|lister|services_?common|executor|buffer|context|error|path|api|scheme|config)\b/;
const DOCS = /^(docs?|website|rfc|blog|readme|site|book|examples?|community|governance)\b/;
const INFRA = /^(ci|release|deps|deps-dev|dev|github|tests?|behavior(_test)?|fuzz|benches?|bench|build|cargo|edge|odev|actions?|license|asf|asf.yaml|chore|scripts|makefile|msrv|clippy|fmt|typos|codecov|nix|docker)\b/;
const GENERIC = /^(ci|deps|deps-dev|release|dev|github|tests?|docs?|website|chore|build|services?|bindings?|layers?|integrations?|license|readme|all|\*|misc|general|io|asf|typo|deps-\w+)$/;
