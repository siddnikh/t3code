import { createFileRoute } from "@tanstack/react-router";

import { ChatWidgetSettings } from "../components/settings/ChatWidgetSettings";

export const Route = createFileRoute("/_chat/settings/widgets")({
  component: ChatWidgetSettings,
});
