import type React from "react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { Accordion } from "@chakra-ui/react";

// The accordion of the filter panels. It is the library's accordion (names, ids, keys, look), but the open sections are
// kept here and change in the very click: the library applies a click a tick later, only for a button that has the focus.
// A closing section stays in place until its closing animation has ended (or, if no animation can run, goes at once).

type State = {
  open: string[];
  closing: string[];
  touched: string[];
  toggle: (value: string) => void;
  finish: (value: string) => void;
};

const AccordionState = createContext<State | null>(null);
const ItemValue = createContext<string>("");

const CLOSING_FALLBACK_MS = 600;

const useAccordionState = () => {
  const state = useContext(AccordionState);
  if (!state)
    throw new Error(
      "A filter accordion part is used outside FilterAccordionRoot"
    );
  return state;
};

export const FilterAccordionRoot = ({
  defaultValue,
  children,
}: {
  defaultValue: string[];
  children: React.ReactNode;
}) => {
  const [open, setOpen] = useState<string[]>(defaultValue);
  const [closing, setClosing] = useState<string[]>([]);
  const [touched, setTouched] = useState<string[]>([]);
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  // no closing timer outlives the accordion
  useEffect(() => {
    const pending = timers.current;
    return () => Object.values(pending).forEach(clearTimeout);
  }, []);

  const finish = useCallback((value: string) => {
    clearTimeout(timers.current[value]);
    setClosing((list) => list.filter((v) => v !== value));
  }, []);

  const toggle = useCallback(
    (value: string) => {
      setTouched((list) => (list.includes(value) ? list : [...list, value]));
      if (open.includes(value)) {
        setOpen(open.filter((v) => v !== value));
        // only where animations run does the section wait for the end of one
        if (document.documentElement.hasAttribute("data-animations")) {
          setClosing((list) => [...list, value]);
          timers.current[value] = setTimeout(
            () => finish(value),
            CLOSING_FALLBACK_MS
          );
        }
      } else {
        finish(value);
        setOpen([...open, value]);
      }
    },
    [open, finish]
  );

  return (
    <AccordionState.Provider value={{ open, closing, touched, toggle, finish }}>
      <Accordion.Root multiple collapsible value={open}>
        {children}
      </Accordion.Root>
    </AccordionState.Provider>
  );
};

export const FilterAccordionItem = ({
  value,
  ...props
}: React.ComponentProps<typeof Accordion.Item>) => (
  <ItemValue.Provider value={value}>
    <Accordion.Item value={value} {...props} />
  </ItemValue.Provider>
);

export const FilterAccordionTrigger = (
  props: React.ComponentProps<typeof Accordion.ItemTrigger>
) => {
  const state = useAccordionState();
  const value = useContext(ItemValue);
  return (
    <Accordion.ItemTrigger
      {...props}
      onClick={(event) => {
        props.onClick?.(event);
        state.toggle(value);
      }}
    />
  );
};

export const FilterAccordionContent = (
  props: React.ComponentProps<typeof Accordion.ItemContent>
) => {
  const state = useAccordionState();
  const value = useContext(ItemValue);
  const open = state.open.includes(value);
  const closing = state.closing.includes(value);
  // a section that is open from the start does not animate open
  const dataState = open
    ? state.touched.includes(value)
      ? "open"
      : undefined
    : "closed";
  return (
    <Accordion.ItemContent
      {...props}
      hidden={!open && !closing}
      data-state={dataState}
      onAnimationEnd={(event) => {
        props.onAnimationEnd?.(event);
        if (event.target === event.currentTarget && !open) state.finish(value);
      }}
    />
  );
};

export const FilterAccordionIndicator = (
  props: React.ComponentProps<typeof Accordion.ItemIndicator>
) => <Accordion.ItemIndicator {...props} />;

export const FilterAccordionBody = (
  props: React.ComponentProps<typeof Accordion.ItemBody>
) => <Accordion.ItemBody {...props} />;
