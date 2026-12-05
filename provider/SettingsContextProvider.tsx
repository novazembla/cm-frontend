import type React from "react";
import { useState } from "react";
import { isObject } from "~/utils";
import type { FrontendSettings } from "~/types/api";
import { readGeoPoint, readTaxMapping } from "~/utils/apiJson";
import { SettingsContext, type ParsedSettings } from "./SettingsContext";

const parseSettings = (input: unknown): ParsedSettings | null => {
  if (!input || !isObject(input)) return null;
  // what the page's getStaticProps returned for frontendSettings; isObject is the guard
  const settings = input as FrontendSettings;
  const taxMapping = readTaxMapping(settings.taxMapping);
  const result = {
    ...settings,
    taxMapping,
    centerOfGravity: readGeoPoint(settings.centerOfGravity),
    taxonomies:
      (settings.taxonomies?.length ?? 0) > 0 && taxMapping
        ? Object.keys(taxMapping).reduce<ParsedSettings["taxonomies"]>(
            (acc, key) => {
              const taxonomy = settings.taxonomies.find(
                (t) =>
                  parseInt(String(t.id), 10) ===
                  parseInt(String(taxMapping[key]), 10)
              );
              if (taxonomy) acc[key] = taxonomy;
              return acc;
            },
            {}
          )
        : {},
    terms:
      (settings.taxonomies?.length ?? 0) > 0
        ? settings.taxonomies.reduce<ParsedSettings["terms"]>((acc, tax) => {
            if ((tax?.terms?.length ?? 0) > 0) {
              for (const term of tax.terms) acc[term.id] = term;
            }
            return acc;
          }, {})
        : {},
  };

  return {
    ...result,
    reducedVisibilityTermIds:
      result.taxonomies.typeOfInstitution?.terms?.reduce<number[]>(
        (acc, term) => {
          if (term?.hasReducedVisibility) acc.push(term.id);
          return acc;
        },
        []
      ) ?? [],
  };
};

// context provider
export const SettingsContextProvider = ({
  frontendSettings,
  children,
}: {
  /** What the page's props hold; parsed to null when it is not an object. */
  frontendSettings: unknown;
  children: React.ReactNode;
}) => {
  const [settings] = useState(parseSettings(frontendSettings));

  return (
    <SettingsContext.Provider value={settings}>
      {children}
    </SettingsContext.Provider>
  );
};
