import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, screen } from "@testing-library/react";
import { FormProvider, useForm } from "react-hook-form";
import { gql } from "@apollo/client";
import { FieldAutocomplete } from "~/components/forms/FieldAutocomplete";
import { renderApp } from "../support/renderApp";

// The search box of the embed creators: the request after the typing pause, the list it shows and what a choice reports.
const searchGQL = gql`
  query locations($where: JSON) {
    locations(where: $where) {
      locations {
        id
        title
      }
      totalCount
    }
  }
`;

let sent: { variables: { where: { fullText: { contains: string } } } }[];

beforeEach(() => {
  vi.useFakeTimers();
  sent = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: unknown, init: { body: string }) => {
      sent.push(JSON.parse(init.body));
      const data = {
        locations: {
          totalCount: 2,
          locations: [
            { id: 9, title: "Zoo" },
            { id: 4, title: "Atelier" },
          ],
        },
      };
      return new Response(JSON.stringify({ data }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    })
  );
});

afterEach(() => {
  vi.useRealTimers();
});

const Form = ({ onSelect }: { onSelect: (item: unknown) => void }) => {
  const methods = useForm();
  return (
    <FormProvider {...methods}>
      <FieldAutocomplete
        id="s"
        name="s"
        label="Ort"
        searchQueryGQL={searchGQL}
        searchQueryDataKey="locations"
        onSelect={onSelect}
      />
    </FormProvider>
  );
};

const settle = (ms: number) =>
  act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
const input = () => screen.getByRole("combobox") as HTMLInputElement;

async function show(onSelect: (item: unknown) => void) {
  await renderApp({
    Component: () => <Form onSelect={onSelect} />,
    locale: "de",
  });
}

async function type(value: string) {
  fireEvent.focus(input());
  fireEvent.input(input(), { target: { value } });
  await settle(0);
}

describe("FieldAutocomplete", () => {
  it("sends one search for the text after the last keystroke, once the pause of 350 ms has passed", async () => {
    await show(vi.fn());
    await type("Mu");
    await type("Mus");
    await settle(300);
    expect(sent).toHaveLength(0);
    await type("Muse");
    await settle(340);
    expect(sent).toHaveLength(0);
    await settle(20);
    expect(sent).toHaveLength(1);
    expect(sent[0].variables.where.fullText.contains).toBe("Muse");
  });

  it("sends nothing for fewer than three characters", async () => {
    await show(vi.fn());
    await type("Mu");
    await settle(1000);
    expect(sent).toHaveLength(0);
  });

  it("does not repeat the search for the same text", async () => {
    await show(vi.fn());
    await type("Muse");
    await settle(400);
    await type("Muse ");
    await type("Muse");
    await settle(400);
    expect(sent).toHaveLength(1);
  });

  it("shows the answer as options and reports the chosen one", async () => {
    const onSelect = vi.fn();
    await show(onSelect);
    await type("Muse");
    await settle(500);
    const options = screen.getAllByRole("option");
    expect(options.map((o) => o.textContent)).toEqual(["Atelier", "Zoo"]);
    fireEvent.click(options[1]);
    await settle(50);
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith({ id: 9, label: "Zoo" });
  });
});
