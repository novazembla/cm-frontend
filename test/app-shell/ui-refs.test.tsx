import { describe, expect, it } from "vitest";
import { createRef } from "react";
import { screen } from "@testing-library/react";
import { renderApp } from "../support/renderApp";
import { Button } from "~/components/ui/Button";
import { IconButton } from "~/components/ui/IconButton";
import { ActiveLink } from "~/components/ui/ActiveLink";

// A ref a caller passes reaches the DOM element of Button, IconButton and ActiveLink (a library component that
// renders them as its child hands them one).

describe("ui components: a ref reaches the DOM element", () => {
  it("Button: the button", async () => {
    const ref = createRef<HTMLButtonElement>();
    await renderApp({
      Component: () => <Button ref={ref}>Los</Button>,
      locale: "de",
    });
    expect(ref.current).toBe(screen.getByRole("button", { name: "Los" }));
  });

  it("IconButton: the button, with its accessible name", async () => {
    const ref = createRef<HTMLButtonElement>();
    await renderApp({
      Component: () => (
        <IconButton ref={ref} aria-label="Schließen" icon={<svg />} />
      ),
      locale: "de",
    });
    expect(ref.current).toBe(screen.getByRole("button", { name: "Schließen" }));
  });

  it("ActiveLink: the ref reaches the anchor", async () => {
    const ref = createRef<HTMLAnchorElement>();
    await renderApp({
      Component: () => (
        <ActiveLink ref={ref} href="/hier">
          Hier
        </ActiveLink>
      ),
      locale: "de",
    });
    expect(ref.current).toBe(screen.getByRole("link", { name: "Hier" }));
    expect(ref.current?.tagName).toBe("A");
  });
});
