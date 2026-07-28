import { createFileRoute } from "@tanstack/react-router";
import { AppEntry } from "@/App";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Space1234 · 학교 특별실 예약" },
      { name: "description", content: "학교 특별실 예약과 시간표 관리를 하나로. 교사, 담당자, 관리자를 위한 예약 시스템." },
      { property: "og:title", content: "Space1234 · 학교 특별실 예약" },
      { property: "og:description", content: "학교 특별실 예약과 시간표 관리를 하나로." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AppEntry,
});
