import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/chain/$id")({
  beforeLoad: () => {
    throw redirect({ to: "/dashboard/chains" });
  },
});
