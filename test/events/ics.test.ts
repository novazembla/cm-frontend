import { afterEach, describe, expect, it, vi } from "vitest";
import { world } from "../fixtures/world";
import {
  buildIcs,
  escapeText,
  eventPageUrl,
  foldLine,
  htmlToLines,
  icsFileName,
  isAllDay,
  locationPageUrl,
  type IcsEvent,
} from "~/utils/ics";
import { must } from "../support/must";

// The builder of the calendar file: its text, its names and its time rules (RFC 5545, the subset the event page uses).

const NOW = new Date("2030-03-28T09:37:00.000Z");
const SITE = "https://culturemap.example";

const base: IcsEvent = {
  id: 76,
  title: "Konzert",
  slug: "konzert",
  address: "",
  metaDesc: "",
  description: "",
  venues: [],
};

const build = (
  event: Partial<IcsEvent>,
  dates: { begin: string; end?: string | null }[],
  language: "de" | "en" = "de"
) =>
  buildIcs({ ...base, ...event }, dates, { language, siteUrl: SITE, now: NOW });

/** The lines of the file with the folds undone. */
const unfold = (text: string) => text.replace(/\r\n /g, "").split("\r\n");
const line = (text: string, name: string) =>
  unfold(text).find(
    (l) => l.startsWith(`${name}:`) || l.startsWith(`${name};`)
  );
const count = (text: string, needle: string) => text.split(needle).length - 1;

const timed = {
  begin: "2030-03-30T17:00:00.000Z",
  end: "2030-03-30T20:00:00.000Z",
};

describe("calendar file: structure", () => {
  it("one date gives one calendar with exactly one event, the fixed header and no calendar name", () => {
    const text = build({}, [timed]);
    const lines = unfold(text);
    expect(lines.slice(0, 5)).toEqual([
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//CultureMap//Event export//EN",
      "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH",
    ]);
    expect(lines.at(-2)).toBe("END:VCALENDAR");
    expect(count(text, "BEGIN:VEVENT")).toBe(1);
    expect(count(text, "END:VEVENT")).toBe(1);
    expect(text).not.toContain("X-WR-CALNAME");
  });

  it("several dates give one event each, in the order given", () => {
    const text = build({}, [
      timed,
      { begin: "2030-04-06T16:00:00.000Z", end: "2030-04-06T19:00:00.000Z" },
    ]);
    expect(count(text, "BEGIN:VEVENT")).toBe(2);
    expect(unfold(text).filter((l) => l.startsWith("DTSTART"))).toEqual([
      "DTSTART:20300330T170000Z",
      "DTSTART:20300406T160000Z",
    ]);
  });

  it("the event holds its properties in a fixed order, and the stamp is the time given", () => {
    const text = build({ address: "<p>Saal</p>", metaDesc: "Text" }, [timed]);
    const props = unfold(text).filter(
      (l) =>
        l !== "" &&
        !/^(BEGIN:VCALENDAR|VERSION|PRODID|CALSCALE|METHOD|END:VCALENDAR)/.test(
          l
        )
    );
    expect(props.map((l) => l.split(/[:;]/)[0])).toEqual([
      "BEGIN",
      "UID",
      "DTSTAMP",
      "DTSTART",
      "DTEND",
      "SUMMARY",
      "LOCATION",
      "DESCRIPTION",
      "URL",
      "END",
    ]);
    expect(line(text, "DTSTAMP")).toBe("DTSTAMP:20300328T093700Z");
  });

  it("a date whose begin is not a time gets no event", () => {
    const text = build({}, [{ begin: "nonsense", end: null }, timed]);
    expect(count(text, "BEGIN:VEVENT")).toBe(1);
    expect(count(build({}, [{ begin: "nonsense" }]), "BEGIN:VEVENT")).toBe(0);
  });

  it("the title and the page address come from the page language", () => {
    const text = build({ title: "Concert", slug: "concert" }, [timed], "en");
    expect(line(text, "SUMMARY")).toBe("SUMMARY:Concert");
    expect(line(text, "URL")).toBe(`URL:${SITE}/en/event/concert/`);
    expect(line(build({}, [timed]), "URL")).toBe(
      `URL:${SITE}/veranstaltung/konzert/`
    );
  });

  it("the page address helpers follow the site's routes", () => {
    expect(eventPageUrl(SITE, "de", "a")).toBe(`${SITE}/veranstaltung/a/`);
    expect(eventPageUrl(SITE, "en", "a")).toBe(`${SITE}/en/event/a/`);
    expect(locationPageUrl(SITE, "de", "b")).toBe(`${SITE}/ort/b/`);
    expect(locationPageUrl(SITE, "en", "b")).toBe(`${SITE}/en/location/b/`);
  });
});

describe("calendar file: line ends, folding and escaping", () => {
  it("every line ends with CRLF, the file ends with CRLF, and no bare line feed exists", () => {
    const text = build(
      { description: "<p>A</p><p>B</p>", address: "<p>x</p><p>y</p>" },
      [timed]
    );
    expect(text.endsWith("\r\n")).toBe(true);
    expect(text.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/);
  });

  it("a long line is folded at 75 octets, a continuation starts with one space, and unfolding gives the line back", () => {
    const title = "Äöü€ ".repeat(40).trim();
    const text = build({ title }, [timed]);
    const encoder = new TextEncoder();
    for (const physical of text.split("\r\n"))
      expect(encoder.encode(physical).length).toBeLessThanOrEqual(75);
    expect(text).toMatch(/\r\n [^\r\n]/);
    expect(line(text, "SUMMARY")).toBe(`SUMMARY:${title}`);
  });

  it("never splits a multi-byte character, not even one of four bytes at the limit", () => {
    for (let pad = 0; pad < 6; pad++) {
      const folded = foldLine(`${"a".repeat(70 + pad)}😀😀😀`);
      for (const physical of folded.split("\r\n")) {
        expect(new TextEncoder().encode(physical).length).toBeLessThanOrEqual(
          75
        );
        expect(physical).not.toContain("�");
      }
      expect(folded.replace(/\r\n /g, "")).toBe(
        `${"a".repeat(70 + pad)}😀😀😀`
      );
    }
  });

  it("a short line is not folded", () => {
    expect(foldLine("SUMMARY:short")).toBe("SUMMARY:short");
  });

  it("escapes backslash, semicolon, comma and line breaks, and removes control characters", () => {
    expect(escapeText("a\\b;c,d")).toBe("a\\\\b\\;c\\,d");
    expect(escapeText("one\ntwo\r\nthree\rfour")).toBe(
      "one\\ntwo\\nthree\\nfour"
    );
    expect(escapeText("a\u0000b\u0007c\u007Fd")).toBe("abcd");
    expect(escapeText("tab\there")).toBe("tab\there");
  });

  it("escapes the title, the location and the description in the file", () => {
    const text = build(
      {
        title: "A; B, C",
        address: "<p>Saal 1; Haus 2, Hof</p>",
        metaDesc: "x\\y",
      },
      [timed]
    );
    expect(line(text, "SUMMARY")).toBe("SUMMARY:A\\; B\\, C");
    expect(line(text, "LOCATION")).toBe("LOCATION:Saal 1\\; Haus 2\\, Hof");
    expect(line(text, "DESCRIPTION")).toContain("x\\\\y\\n\\n");
    // URL is a URI value, not text: it is not escaped
    expect(line(build({ slug: "a,b;c" }, [timed]), "URL")).toBe(
      `URL:${SITE}/veranstaltung/a,b;c/`
    );
  });
});

describe("calendar file: times", () => {
  it.each([
    [
      "the day before the spring clock change",
      "2030-03-30T17:00:00.000Z",
      "2030-03-30T20:00:00.000Z",
      "20300330T170000Z",
      "20300330T200000Z",
    ],
    [
      "the day after the spring clock change",
      "2030-03-31T16:00:00.000Z",
      "2030-03-31T18:00:00.000Z",
      "20300331T160000Z",
      "20300331T180000Z",
    ],
    [
      "the day before the autumn clock change",
      "2030-10-26T16:00:00.000Z",
      "2030-10-26T18:00:00.000Z",
      "20301026T160000Z",
      "20301026T180000Z",
    ],
    [
      "the day after the autumn clock change",
      "2030-10-27T17:00:00.000Z",
      "2030-10-27T19:00:00.000Z",
      "20301027T170000Z",
      "20301027T190000Z",
    ],
  ])(
    "%s: begin and end are the UTC times as given",
    (_name, begin, end, start, stop) => {
      const text = build({}, [{ begin, end }]);
      expect(line(text, "DTSTART")).toBe(`DTSTART:${start}`);
      expect(line(text, "DTEND")).toBe(`DTEND:${stop}`);
    }
  );

  it.each([
    ["missing", undefined],
    ["null", null],
    ["not a time", "nonsense"],
    ["equal to the begin", timed.begin],
    ["before the begin", "2030-03-30T16:00:00.000Z"],
  ])("an end that is %s leaves out DTEND", (_name, end) => {
    const text = build({}, [{ begin: timed.begin, end }]);
    expect(line(text, "DTSTART")).toBe("DTSTART:20300330T170000Z");
    expect(text).not.toContain("DTEND");
  });

  it("a valid end gives DTEND", () => {
    expect(line(build({}, [timed]), "DTEND")).toBe("DTEND:20300330T200000Z");
  });
});

describe("calendar file: all-day dates", () => {
  it.each([
    ["winter midnight", "2030-03-30T23:00:00.000Z", "20300331", "20300401"],
    ["summer midnight", "2030-06-30T22:00:00.000Z", "20300701", "20300702"],
    [
      "the day of the autumn clock change",
      "2030-10-26T22:00:00.000Z",
      "20301027",
      "20301028",
    ],
    [
      "the last day of a month",
      "2030-04-29T22:00:00.000Z",
      "20300430",
      "20300501",
    ],
    [
      "the last day of a year",
      "2030-12-30T23:00:00.000Z",
      "20301231",
      "20310101",
    ],
  ])(
    "%s: DTSTART and DTEND are dates, the end the next day",
    (_name, at, start, stop) => {
      const text = build({}, [{ begin: at, end: at }]);
      expect(line(text, "DTSTART")).toBe(`DTSTART;VALUE=DATE:${start}`);
      expect(line(text, "DTEND")).toBe(`DTEND;VALUE=DATE:${stop}`);
    }
  );

  it("the page's rule: the begin equals the end before 06:00 Berlin time; later, or another end, is a timed date", () => {
    expect(
      isAllDay({
        begin: "2030-03-30T23:00:00.000Z",
        end: "2030-03-30T23:00:00.000Z",
      })
    ).toBe(true);
    // 05:30 Berlin
    expect(
      isAllDay({
        begin: "2030-03-30T04:30:00.000Z",
        end: "2030-03-30T04:30:00.000Z",
      })
    ).toBe(true);
    // 06:00 Berlin
    expect(
      isAllDay({
        begin: "2030-03-30T05:00:00.000Z",
        end: "2030-03-30T05:00:00.000Z",
      })
    ).toBe(false);
    expect(
      isAllDay({
        begin: "2030-03-30T23:00:00.000Z",
        end: "2030-03-31T00:30:00.000Z",
      })
    ).toBe(false);
    expect(isAllDay({ begin: "2030-03-30T23:00:00.000Z", end: null })).toBe(
      false
    );
    expect(
      isAllDay({ begin: "2030-03-30T23:00:00.000Z", end: "nonsense" })
    ).toBe(false);
  });

  // a failing time-zone test must not leave the zone switched for the tests after it
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("the result does not depend on the time zone of the process", () => {
    const dates = [
      { begin: "2030-03-30T23:00:00.000Z", end: "2030-03-30T23:00:00.000Z" },
      { begin: "2030-03-30T17:00:00.000Z", end: "2030-03-30T20:00:00.000Z" },
    ];
    const expected = build({}, dates);
    const names: string[] = [];
    for (const [zone, hourAtNoonUtc] of [
      ["America/New_York", [7, 8]],
      ["Asia/Tokyo", [21]],
    ] as const) {
      vi.stubEnv("TZ", zone);
      // the guard: the switch has taken effect, or this test would pass without testing anything
      expect(hourAtNoonUtc).toContain(
        new Date(Date.UTC(2030, 0, 1, 12)).getHours()
      );
      names.push(zone);
      expect(build({}, dates)).toBe(expected);
      expect(icsFileName("konzert", [dates[0]])).toBe("konzert-2030-03-31.ics");
    }
    expect(names).toHaveLength(2);
  });
});

describe("calendar file: identity", () => {
  it("the same date gives the same UID on every export; two dates give two; the host is the site's", () => {
    const first = build({}, [timed]);
    const again = buildIcs(base, [timed], {
      language: "de",
      siteUrl: SITE,
      now: new Date("2031-01-01T00:00:00.000Z"),
    });
    expect(line(first, "UID")).toBe(
      "UID:76-20300330T170000Z@culturemap.example"
    );
    expect(line(again, "UID")).toBe(line(first, "UID"));
    const two = unfold(
      build({}, [timed, { begin: "2030-04-06T16:00:00.000Z" }])
    ).filter((l) => l.startsWith("UID:"));
    expect(new Set(two).size).toBe(2);
    expect(
      line(
        buildIcs(base, [timed], {
          language: "de",
          siteUrl: "http://127.0.0.1:4502",
          now: NOW,
        }),
        "UID"
      )
    ).toBe("UID:76-20300330T170000Z@127.0.0.1:4502");
  });
});

describe("calendar file: location and description", () => {
  const complete = must(
    world.data("frontendSettings+event", { slug: "event-complete-de" }).event
  );
  const recorded = (language: "de" | "en"): IcsEvent => ({
    id: complete.id,
    title: complete.title[language],
    slug: complete.slug[language],
    address: must(complete.address),
    metaDesc: must(complete.metaDesc)[language],
    description: must(complete.description)[language],
    venues: complete.locations.map((l) => ({
      title: l.title[language],
      slug: l.slug[language],
    })),
  });

  it("the recorded event: the address lines, then the venue names; a venue named in the address is not named twice", () => {
    const text = buildIcs(recorded("de"), complete.dates.slice(0, 1), {
      language: "de",
      siteUrl: SITE,
      now: NOW,
    });
    expect(line(text, "LOCATION")).toBe(
      "LOCATION:Kulturhaus Karlshorst\\, Treskowallee 112\\, 10318 Berlin\\, Rathaus Lichtenberg\\, Museum Lichtenberg im Stadthaus"
    );
  });

  it("no address and no venue: no LOCATION; only venues: only their names; an empty name is left out", () => {
    expect(build({}, [timed])).not.toContain("LOCATION");
    expect(
      line(
        build(
          {
            venues: [
              { title: "Halle", slug: "halle" },
              { title: " ", slug: "x" },
            ],
          },
          [timed]
        ),
        "LOCATION"
      )
    ).toBe("LOCATION:Halle");
    expect(build({ address: "<p> </p>" }, [timed])).not.toContain("LOCATION");
  });

  it("a venue with an address: its name, then the street and the post code lines", () => {
    const venue = {
      title: "Halle",
      slug: "halle",
      address: {
        co: "c/o Verein",
        street1: "Marktstr.",
        houseNumber: "5a",
        street2: "Hinterhaus",
        postCode: "10365",
        city: "Berlin",
      },
    };
    expect(
      line(
        build({ address: "<p>Im Hof</p>", venues: [venue] }, [timed]),
        "LOCATION"
      )
    ).toBe("LOCATION:Im Hof\\, Halle\\, Marktstr. 5a\\, 10365 Berlin");
    expect(line(build({ venues: [venue] }, [timed]), "LOCATION")).toBe(
      "LOCATION:Halle\\, Marktstr. 5a\\, 10365 Berlin"
    );
  });

  it("the event's full address names the place instead of the free-text address, with the venues after it", () => {
    const fullAddress = {
      street1: "Siegfriedstraße",
      houseNumber: "100",
      postCode: "10365",
      city: "Berlin",
    };
    expect(
      line(
        build(
          {
            address: "<p>Im Hof</p>",
            fullAddress,
            venues: [{ title: "Halle", slug: "halle" }],
          },
          [timed]
        ),
        "LOCATION"
      )
    ).toBe("LOCATION:Siegfriedstraße 100\\, 10365 Berlin\\, Halle");
    expect(
      line(
        build({ address: "<p>Im Hof</p>", fullAddress: {} }, [timed]),
        "LOCATION"
      )
    ).toBe("LOCATION:Im Hof");
  });

  it("a partial address: empty parts are skipped", () => {
    const only = (address: object) =>
      line(
        build({ venues: [{ title: "Halle", slug: "halle", address }] }, [
          timed,
        ]),
        "LOCATION"
      );
    expect(
      only({
        street1: "Marktstr.",
        houseNumber: "",
        postCode: "",
        city: "Berlin",
      })
    ).toBe("LOCATION:Halle\\, Marktstr.\\, Berlin");
    expect(
      only({ street1: "", houseNumber: "5", postCode: "10365", city: "" })
    ).toBe("LOCATION:Halle\\, 5\\, 10365");
    expect(
      only({
        co: "c/o X",
        street2: "Y",
        street1: "",
        houseNumber: "",
        postCode: "",
        city: "",
      })
    ).toBe("LOCATION:Halle");
  });

  it("a venue without an address, or with a null one, is named only", () => {
    const text = build(
      {
        venues: [
          { title: "Halle", slug: "halle" },
          { title: "Hof", slug: "hof", address: null },
        ],
      },
      [timed]
    );
    expect(line(text, "LOCATION")).toBe("LOCATION:Halle\\, Hof");
  });

  it("a venue that the location text names is not named twice, but its address lines follow", () => {
    const venues = [
      {
        title: "Halle",
        slug: "halle",
        address: {
          street1: "Marktstr.",
          houseNumber: "5",
          postCode: "10365",
          city: "Berlin",
        },
      },
    ];
    expect(
      line(build({ address: "<p>Halle</p>", venues }, [timed]), "LOCATION")
    ).toBe("LOCATION:Halle\\, Marktstr. 5\\, 10365 Berlin");
  });

  it("an address line the location text already holds is not repeated", () => {
    const venues = [
      {
        title: "Halle",
        slug: "halle",
        address: {
          street1: "Marktstr.",
          houseNumber: "5",
          postCode: "10365",
          city: "Berlin",
        },
      },
    ];
    expect(
      line(
        build({ address: "<p>Halle<br>Marktstr. 5</p>", venues }, [timed]),
        "LOCATION"
      )
    ).toBe("LOCATION:Halle\\, Marktstr. 5\\, 10365 Berlin");
  });

  it("each of several venues brings its own address lines", () => {
    const venues = [
      {
        title: "A",
        slug: "a",
        address: {
          street1: "Weg",
          houseNumber: "1",
          postCode: "10000",
          city: "Berlin",
        },
      },
      {
        title: "B",
        slug: "b",
        address: {
          street1: "Allee",
          houseNumber: "2",
          postCode: "20000",
          city: "Hamburg",
        },
      },
    ];
    expect(line(build({ venues }, [timed]), "LOCATION")).toBe(
      "LOCATION:A\\, Weg 1\\, 10000 Berlin\\, B\\, Allee 2\\, 20000 Hamburg"
    );
  });

  it("the venue name is compared without regard to case", () => {
    const text = build(
      { address: "<p>HALLE</p>", venues: [{ title: "Halle", slug: "halle" }] },
      [timed]
    );
    expect(line(text, "LOCATION")).toBe("LOCATION:HALLE");
  });

  it("the description: the teaser, a blank line, the page address and one line per venue, in German", () => {
    const text = buildIcs(recorded("de"), complete.dates.slice(0, 1), {
      language: "de",
      siteUrl: SITE,
      now: NOW,
    });
    expect(line(text, "DESCRIPTION")).toBe(
      "DESCRIPTION:Diese Veranstaltung hat jedes Feld ausgefüllt: alle Veranstaltungsarten\\, alle Begriffe der Barrierefreiheit\\, vier Termine\\, drei Orte\\, Bilder\\, Eintritt\\, Veranstalter*in und Social Media.\\n\\n" +
        `${SITE}/veranstaltung/event-complete-de/\\n` +
        `Rathaus Lichtenberg: ${SITE}/ort/rathaus-lichtenberg/\\n` +
        `Museum Lichtenberg im Stadthaus: ${SITE}/ort/museum-lichtenberg-im-stadthaus/\\n` +
        `Kulturhaus Karlshorst: ${SITE}/ort/kulturhaus-karlshorst/`.replace(
          /\n/g,
          "\\n"
        )
    );
  });

  it("the venue links of the English file use /en/location/", () => {
    const text = buildIcs(recorded("en"), complete.dates.slice(0, 1), {
      language: "en",
      siteUrl: SITE,
      now: NOW,
    });
    const description = must(line(text, "DESCRIPTION"));
    expect(description).toContain(
      `Lichtenberg Town Hall: ${SITE}/en/location/lichtenberg-town-hall/`
    );
    expect(description).toContain(`${SITE}/en/event/event-complete-en/`);
    expect(description).not.toContain("/ort/");
  });

  it("without a teaser the description starts with the page address; with no description text it takes the meta description", () => {
    expect(line(build({}, [timed]), "DESCRIPTION")).toBe(
      `DESCRIPTION:${SITE}/veranstaltung/konzert/`
    );
    expect(
      line(build({ metaDesc: "Aus der Meta" }, [timed]), "DESCRIPTION")
    ).toMatch(/^DESCRIPTION:Aus der Meta\\n\\n/);
  });

  it("the teaser is the description's text when a meta description exists too", () => {
    expect(
      line(
        build(
          {
            metaDesc: "Kurze SEO-Zeile",
            description: "<p>Aus der Beschreibung</p>",
          },
          [timed]
        ),
        "DESCRIPTION"
      )
    ).toBe(
      `DESCRIPTION:Aus der Beschreibung\\n\\n${SITE}/veranstaltung/konzert/`
    );
  });

  it("a description that shows no text gives way to the meta description", () => {
    for (const description of ["", "<p></p>", "<p> </p><br>"]) {
      expect(
        line(
          build({ metaDesc: "Aus der Meta", description }, [timed]),
          "DESCRIPTION"
        )
      ).toBe(`DESCRIPTION:Aus der Meta\\n\\n${SITE}/veranstaltung/konzert/`);
    }
  });

  it("a description longer than 300 characters is cut at a space even when a meta description exists", () => {
    const words = Array.from({ length: 120 }, (_, i) => `wort${i}`).join(" ");
    const description = must(
      line(
        build({ metaDesc: "Kurz", description: `<p>${words}</p>` }, [timed]),
        "DESCRIPTION"
      )
    );
    const teaser = description.slice("DESCRIPTION:".length).split("\\n")[0];
    expect(teaser.length).toBeLessThanOrEqual(301);
    expect(teaser.endsWith("…")).toBe(true);
    expect(words.startsWith(teaser.slice(0, -1))).toBe(true);
    expect(words.charAt(teaser.length - 1)).toBe(" ");
  });

  it("a teaser longer than 300 characters is cut at a space and ends with an ellipsis", () => {
    const words = Array.from({ length: 120 }, (_, i) => `wort${i}`).join(" ");
    const description = must(
      line(build({ metaDesc: words }, [timed]), "DESCRIPTION")
    );
    const teaser = description.slice("DESCRIPTION:".length).split("\\n")[0];
    expect(teaser.length).toBeLessThanOrEqual(301);
    expect(teaser.endsWith("…")).toBe(true);
    expect(words.startsWith(teaser.slice(0, -1))).toBe(true);
    expect(words.charAt(teaser.length - 1)).toBe(" ");
  });
});

describe("calendar file: HTML to text", () => {
  it("paragraphs and line breaks become lines; entities and inline tags become their text", () => {
    expect(
      htmlToLines(
        "<p>Eins &amp; zwei</p><p>drei<br>vier <b>fett <i>schief</i></b></p>"
      )
    ).toEqual(["Eins & zwei", "drei", "vier fett schief"]);
  });

  it("a non-breaking space is a space, runs of white space collapse, empty lines go", () => {
    expect(
      htmlToLines("<p>a&nbsp;&nbsp;b</p><p> </p>\n<div>  c  </div>")
    ).toEqual(["a b", "c"]);
    expect(htmlToLines("")).toEqual([]);
  });

  it("scripts and styles are skipped, and nothing in the markup runs or loads", () => {
    expect(
      htmlToLines(
        '<p>sichtbar</p><script>window.__ran = true</script><style>p{color:red}</style><img src="x" onerror="window.__ran = true">'
      )
    ).toEqual(["sichtbar"]);
    expect(Reflect.get(window, "__ran")).toBeUndefined();
  });

  it("two paragraphs without a meta text give a description without markers", () => {
    const text = build(
      {
        description:
          "<p>Erster Absatz.</p><p>Zweiter Absatz.</p><p>Dritter Absatz.</p>",
      },
      [timed]
    );
    const description = must(line(text, "DESCRIPTION"));
    expect(description).toContain(
      "Erster Absatz.\\nZweiter Absatz.\\nDritter Absatz."
    );
    expect(description).not.toMatch(/PPPPPP|BBBRRR/);
  });

  it("entities in the title are decoded", () => {
    expect(line(build({ title: "Rock &amp; Roll" }, [timed]), "SUMMARY")).toBe(
      "SUMMARY:Rock & Roll"
    );
  });
});

describe("calendar file: file names", () => {
  it("one date: the slug and the Berlin day of the begin, also just after midnight Berlin time", () => {
    expect(
      icsFileName("konzert", [{ begin: "2030-03-30T17:00:00.000Z" }])
    ).toBe("konzert-2030-03-30.ics");
    // 00:30 Berlin on 31 March is still 30 March in UTC
    expect(
      icsFileName("konzert", [{ begin: "2030-03-30T23:30:00.000Z" }])
    ).toBe("konzert-2030-03-31.ics");
  });

  it("several dates: the slug only", () => {
    expect(
      icsFileName("konzert", [
        { begin: "2030-03-30T17:00:00.000Z" },
        { begin: "2030-04-06T16:00:00.000Z" },
      ])
    ).toBe("konzert.ics");
  });

  it("characters outside letters, digits, underscore and dash become a dash, and a long slug is cut", () => {
    expect(icsFileName("a/b c.d", [])).toBe("a-b-c-d.ics");
    expect(icsFileName("x".repeat(300), []).length).toBe(100 + ".ics".length);
    expect(icsFileName("", [])).toBe("event.ics");
  });
});
