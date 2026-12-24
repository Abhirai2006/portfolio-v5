import { createFileRoute, redirect } from "@tanstack/react-router";

// The reef gave way to the Mariana Trench (V98): old links still arrive.
export const Route = createFileRoute("/reef")({
  beforeLoad: () => {
    throw redirect({ to: "/mariana", statusCode: 301 });
  },
});
