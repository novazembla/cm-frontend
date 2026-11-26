# Product rules

These files hold the current rules that the CultureMap website obeys. Each rule states what holds today, not how it came about; git and the round tags hold the history. Read the file of the area you work on.

- `contract.md` – the contract with the API: GraphQL documents, the preview token, preview mode.
- `site.md` – pages and data, languages and route twins, accessibility and privacy, the suggestion forms.

The API's own rules (who sees what, tokens, CORS, error codes) are in the monorepo's `docs/rules/`; this repo relies on them and does not restate them.

Changing a rule is an owner decision. Make the change by editing the rule here, in the same commit as the code change.

Rules that are decided but not yet met by the code are not listed here. Each one lives in its open bug entry in `docs/known-bugs/`, under **What it should do**.

A test that holds an owner decision may name the rule file and rule title in its header comment, so a grep for the title finds it.

Rules about the code are in `docs/architecture.md` ("Code rules"); rules about tests are in `docs/testing/README.md`.
