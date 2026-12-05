import { expect, test } from "../fixtures";
import {
  LABEL,
  TEXT,
  UPLOAD,
  declineTracking,
  fileInput,
  imageFile,
  openForm,
  turnOn,
} from "./helpers";

// F2 the file picker once, against the mock's POST /suggestionImage. Browser-only reason: a real file chosen in the
// field and sent as real multipart data. The rest of the upload (limits and their messages, progress, cancel, the
// status poll, the image in the submitted data, both forms) is proven in jsdom (test/suggestions/uploads.test.tsx
// and uploads-timing.test.tsx).

test.describe("image upload", { tag: ["@desktop"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("F2-3 a good file is posted as multipart data and the image id fills the form", async ({
    page,
    mock,
  }) => {
    const t = TEXT.de;
    const file = imageFile();
    await openForm(page, "location", "de");
    await turnOn(page, LABEL.de.rights);
    await fileInput(page).setInputFiles(file);

    await expect(page.getByText(t.processing, { exact: true })).toBeVisible();
    await expect(page.getByText(t.prompt, { exact: true })).toHaveCount(0);
    const [row] = (await mock.requests({ key: UPLOAD })) as Array<{
      bytes?: number;
      contentType?: string;
      side: string;
    }>;
    expect(row.contentType).toMatch(/^multipart\/form-data/);
    expect(row.bytes).toBeGreaterThanOrEqual(file.buffer.length);
    // the fields for the image are open now
    await expect(page.getByLabel(LABEL.de.alt)).toBeEnabled();
    await expect(page.getByLabel(LABEL.de.credits)).toBeEnabled();
  });
});
