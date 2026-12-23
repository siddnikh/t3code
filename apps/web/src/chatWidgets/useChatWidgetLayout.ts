import type { ChatWidgetLayout } from "@t3tools/contracts/chatWidget";
import type { ClientSettings } from "@t3tools/contracts/settings";

import { useClientSettings } from "~/hooks/useSettings";

const selectChatWidgetLayout = ({ chatWidgetLayout }: ClientSettings): ChatWidgetLayout | null =>
  chatWidgetLayout.left.length === 0 && chatWidgetLayout.right.length === 0
    ? null
    : chatWidgetLayout;

/** The user's widgets, or null while none are placed. */
export const useChatWidgetLayout = () => useClientSettings(selectChatWidgetLayout);
