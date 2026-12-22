import { type RouteConfig, index, layout, route } from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("auth", "routes/auth.tsx"),
  route("api/ai", "routes/api.ai.ts"),
  route("api/job", "routes/api.job.ts"),
  layout("routes/shell.tsx", [
    route("dashboard", "routes/dashboard.tsx"),
    route("analyze", "routes/analyze.tsx"),
    route("resume/:id", "routes/resume.tsx"),
    route("tailor", "routes/tailor.tsx"),
    route("builder", "routes/builder.tsx"),
    route("builder/:id", "routes/editor.tsx"),
    route("settings", "routes/settings.tsx"),
  ]),
] satisfies RouteConfig;
