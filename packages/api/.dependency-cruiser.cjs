/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: "domain-is-pure",
      comment: "domain (entities + ports) must not depend on outer layers",
      severity: "error",
      from: { path: "^src/domain/" },
      to: { path: "^src/(services|adapters|routes)/" },
    },
    {
      name: "services-no-adapters",
      comment: "services depend on ports (domain), never on concrete adapters or routes",
      severity: "error",
      from: { path: "^src/services/" },
      to: { path: "^src/(adapters|routes)/" },
    },
    {
      name: "adapters-no-services-routes",
      comment: "adapters implement ports; they must not reach into services or routes",
      severity: "error",
      from: { path: "^src/adapters/" },
      to: { path: "^src/(services|routes)/" },
    },
    {
      name: "routes-no-adapters",
      comment: "routes receive services via context; they must not import concrete adapters",
      severity: "error",
      from: { path: "^src/routes/" },
      to: { path: "^src/adapters/" },
    },
    {
      name: "prompts-are-pure",
      comment: "prompts are pure business knowledge — no services/adapters/routes",
      severity: "error",
      from: { path: "^src/prompts/" },
      to: { path: "^src/(services|adapters|routes)/" },
    },
  ],
  options: {
    tsConfig: { fileName: "tsconfig.json" },
    tsPreCompilationDeps: true,
    includeOnly: "^src/",
    // Architecture rules constrain production code; tests legitimately cross layers
    // to wire test doubles.
    exclude: "\\.(test|spec)\\.[jt]sx?$",
  },
};
