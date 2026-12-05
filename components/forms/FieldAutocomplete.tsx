import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { TypedDocumentNode } from "@apollo/client";
import { useLazyQuery } from "@apollo/client/react";
import { CombinedGraphQLErrors } from "@apollo/client/errors";
import { ignoreAbort } from "~/services/ignoreAbort";
import debounce from "lodash/debounce";
import { useFormContext } from "react-hook-form";
import { flattenErrors } from "./helpers";

import {
  Combobox,
  Input,
  VisuallyHidden,
  Field,
  chakra,
  createListCollection,
  useComboboxStyles,
} from "@chakra-ui/react";
import { FieldLabel } from "~/components/forms/FieldLabel";

import { useAppTranslations } from "~/hooks/useAppTranslations";
import type { ListQueryVars, Translated } from "~/types/api";

export interface FieldAutocompleteItem {
  label: string;
  id: number;
}

export interface FieldAutocompleteSettings {
  placeholder?: string;
  hideLabel?: boolean;
}

// The distance between the input and the list below it.
const LIST_GAP = 8;

// One function for all renders: a new one each time would make the collection new each time.
const defaultResultItemToString = (item: FieldAutocompleteItem) =>
  item?.label ?? String(item?.id);

type SearchHit = { id: number; title: Translated };
/** What a search document answers: per key a total and the list of hits under the same key. */
type SearchAnswer = Record<string, Record<string, number | SearchHit[]> | null>;

// The "searching" row looks like the "nothing found" row.
const LoadingRow = ({ children }: { children: React.ReactNode }) => {
  const styles = useComboboxStyles();
  return (
    <chakra.div css={styles.empty} cursor="pointer">
      {children}
    </chakra.div>
  );
};

export const FieldAutocomplete = ({
  settings,
  id,
  label,
  name,
  isRequired,
  isDisabled,
  onSelect,
  resultItemToString = defaultResultItemToString,
  searchQueryGQL,
  searchQueryDataKey,
}: {
  settings?: FieldAutocompleteSettings;
  item?: FieldAutocompleteItem | undefined;
  id: string;
  isRequired?: boolean;
  isDisabled?: boolean;
  label: string;
  name: string;
  onSelect: (item: FieldAutocompleteItem) => void;
  resultItemToString?: (item: FieldAutocompleteItem) => string;
  searchQueryGQL: TypedDocumentNode<SearchAnswer, ListQueryVars>;
  searchQueryDataKey: string;
}) => {
  const { t, getMultilangValue } = useAppTranslations();

  const [findItems, { loading, data, error }] = useLazyQuery(searchQueryGQL, {
    fetchPolicy: "no-cache",
  });

  const {
    formState: { errors },
  } = useFormContext();

  // One debounced function for the life of the component, so that keystrokes inside the pause join into one request.
  // The query function is read through a ref: its identity changes between renders.
  const findRef = useRef(findItems);
  useLayoutEffect(() => {
    findRef.current = findItems;
  });
  const lastTerm = useRef("");
  // biome-ignore lint/nursery/useReactCompiler: false positive of the nursery rule; the ref is read only inside the timer, when the pause has passed, never while rendering
  const search = useMemo(
    () =>
      // biome-ignore lint/nursery/useReactCompiler: false positive of the nursery rule, for the same reason: the ref is read only inside the timer
      debounce((term: string) => {
        if (term === lastTerm.current) return;
        lastTerm.current = term;
        ignoreAbort(
          findRef.current({
            variables: {
              where: {
                fullText: {
                  contains: term,
                  mode: "insensitive",
                },
              },
            },
          })
        );
      }, 350),
    []
  );
  useEffect(() => () => search.cancel(), [search]);

  const [inputValue, setInputValue] = useState("");
  const [wantsOpen, setWantsOpen] = useState(false);

  const items = useMemo(() => {
    let searchResult: FieldAutocompleteItem[] = [];
    const group = data?.[searchQueryDataKey];
    const hits = group?.[searchQueryDataKey];
    if (group && Array.isArray(hits) && Number(group.totalCount) > 0) {
      searchResult = hits.map((item) => ({
        id: item.id,
        label: getMultilangValue(item.title),
      }));

      searchResult.sort(
        (item: FieldAutocompleteItem, item2: FieldAutocompleteItem) => {
          if (item.label < item2.label) {
            return -1;
          }
          if (item2.label > item.label) {
            return 1;
          }
          return 0;
        }
      );
    }
    return searchResult;
  }, [data, getMultilangValue, searchQueryDataKey]);

  const collection = useMemo(
    () =>
      createListCollection({
        items: loading ? [] : items,
        itemToString: resultItemToString,
        itemToValue: (item: FieldAutocompleteItem) => String(item.id),
      }),
    [items, loading, resultItemToString]
  );

  // The list shows only while a search is under way or has answered, never as an empty box.
  // An answer that carries GraphQL errors does not open it; a network or server error does.
  const failed = Boolean(error) && !CombinedGraphQLErrors.is(error);
  const showList =
    wantsOpen && inputValue.length > 2 && Boolean(loading || data || failed);

  const flattenedErrors = flattenErrors(errors);

  const labelElement = <FieldLabel mb="0.5">{label}</FieldLabel>;

  return (
    <Field.Root
      id={id}
      invalid={!!flattenedErrors[name]?.message}
      required={isRequired}
      disabled={isDisabled}
    >
      {settings?.hideLabel ? (
        <VisuallyHidden>{labelElement}</VisuallyHidden>
      ) : (
        labelElement
      )}

      <Combobox.Root
        collection={collection}
        inputValue={inputValue}
        onInputValueChange={({ inputValue: value }) => {
          setInputValue(value);
          if (value.length > 2) search(value);
          else search.cancel();
        }}
        open={showList}
        onOpenChange={({ open }) => setWantsOpen(open)}
        value={[]}
        onSelect={({ itemValue }) => {
          const picked = collection.find(itemValue);
          if (picked) onSelect(picked);
        }}
        translations={{
          // The hidden announcement uses the words of the visible list.
          noResults: t(
            "forms.select.autocomplete.search.notfound",
            "Nothing found"
          ),
          loading: t(
            "forms.select.autocomplete.search.loading",
            "Searching the database"
          ),
          resultsCount: (count) =>
            t(
              "forms.select.autocomplete.search.resultsCount",
              count === 1 ? "{{count}} result" : "{{count}} results",
              { count }
            ),
        }}
        selectionBehavior="clear"
        allowCustomValue
        loading={loading}
        positioning={{
          placement: "bottom-start",
          sameWidth: true,
          gutter: LIST_GAP,
        }}
        lazyMount
        unmountOnExit
      >
        <Combobox.Control>
          <Combobox.Input asChild>
            <Input
              aria-required={isRequired ? "true" : undefined}
              placeholder={settings?.placeholder ?? ""}
            />
          </Combobox.Input>
        </Combobox.Control>
        <Combobox.Positioner>
          <Combobox.Content>
            {collection.items.map((item) => (
              <Combobox.Item key={item.id} item={item}>
                <Combobox.ItemText>{item.label}</Combobox.ItemText>
              </Combobox.Item>
            ))}
            {!loading && (
              <Combobox.Empty>
                {t(
                  "forms.select.autocomplete.search.notfound",
                  "Nothing found"
                )}
              </Combobox.Empty>
            )}
            {loading && (
              <LoadingRow>
                {t(
                  "forms.select.autocomplete.search.loading",
                  "Searching the database"
                )}
              </LoadingRow>
            )}
          </Combobox.Content>
        </Combobox.Positioner>
      </Combobox.Root>
    </Field.Root>
  );
};
