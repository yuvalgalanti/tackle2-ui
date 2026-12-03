import { ReactNode, createContext, useContext, useState } from "react";
import { useTranslation } from "react-i18next";
import { matchPath, useLocation } from "react-router-dom";
import { ToggleGroup, ToggleGroupItem } from "@patternfly/react-core";

import { AdminPaths } from "@app/Paths";
import { useHasSomeScopes } from "@app/auth";

import "./DiscoveryRulesLayout.css";

type DiscoveryLayout = "bundles" | "direct";
const storageKey = "discovery-rules-layout";

const DiscoveryLayoutContext = createContext<{
  layout: DiscoveryLayout;
  selectLayout: (layout: DiscoveryLayout) => void;
}>({ layout: "bundles", selectLayout: () => undefined });

export const useDiscoveryRulesLayout = () => useContext(DiscoveryLayoutContext);

export const DiscoveryRulesLayoutProvider = ({
  children,
}: {
  children: ReactNode;
}) => {
  const [layout, setLayout] = useState<DiscoveryLayout>(() => {
    try {
      return sessionStorage.getItem(storageKey) === "direct"
        ? "direct"
        : "bundles";
    } catch {
      return "bundles";
    }
  });

  const selectLayout = (next: DiscoveryLayout) => {
    setLayout(next);
    try {
      sessionStorage.setItem(storageKey, next);
    } catch {
      // The switcher still works for the lifetime of the mounted app.
    }
  };
  return (
    <DiscoveryLayoutContext.Provider value={{ layout, selectLayout }}>
      {children}
    </DiscoveryLayoutContext.Provider>
  );
};

export const DiscoveryRulesMasthead = ({
  children,
}: {
  children: ReactNode;
}) => {
  const { pathname } = useLocation();
  const { t } = useTranslation();
  const { layout, selectLayout } = useDiscoveryRulesLayout();
  const canView = useHasSomeScopes(["rulesets:get"]);
  const inDiscovery = [
    AdminPaths.discoverers,
    AdminPaths.technologyDiscovery,
    AdminPaths.ruleBundles,
    AdminPaths.discoveryBundle,
  ].some((path) => matchPath(path, pathname));

  if (!inDiscovery || !canView) return <>{children}</>;

  return (
    <div className="discovery-prototype-masthead">
      <div className="discovery-prototype-bar">
        <span id="discovery-prototype-layout-label">
          {t("discoverers.layoutLabel")}
        </span>
        <ToggleGroup
          isCompact
          aria-labelledby="discovery-prototype-layout-label"
        >
          <ToggleGroupItem
            text={t("discoverers.withRuleBundles")}
            isSelected={layout === "bundles"}
            onChange={() => selectLayout("bundles")}
          />
          <ToggleGroupItem
            text={t("discoverers.directRules")}
            isSelected={layout === "direct"}
            onChange={() => selectLayout("direct")}
          />
        </ToggleGroup>
      </div>
      {children}
    </div>
  );
};
