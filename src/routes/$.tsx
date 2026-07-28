import { createFileRoute } from "@tanstack/react-router";
import { AppEntry } from "@/App";

export const Route = createFileRoute("/$")({
  component: AppEntry,
});
