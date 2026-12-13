import { createFileRoute, redirect } from "@tanstack/react-router";

// The cosmos was previewed here while it was built; it is now the opening at "/" (V34).
export const Route = createFileRoute("/cosmos")({
  beforeLoad: ({ location }) => {
    throw redirect({ href: `/${location.searchStr ?? ""}`, statusCode: 301 });
  },
});
