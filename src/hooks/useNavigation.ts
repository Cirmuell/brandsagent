import { useState } from "react";
import type { NavTab } from "@/types";

export function useNavigation(initial: NavTab = "dashboard") {
  const [activeTab, setActiveTab] = useState<NavTab>(initial);
  return { activeTab, setActiveTab };
}
