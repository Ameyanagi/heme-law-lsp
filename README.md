# Heme Law

Navigate **US Code sections** and **Japanese statute articles** in open
plain-text drafts. `lawls` is an experimental [Heme](https://github.com/Ameyanagi/heme-lsp)
language server written in Blood. The included VS Code extension launches
one local server for `.uslaw` and `.jplaw` files.

The server reads editor snapshots over standard I/O. It has no filesystem or
network capability. Hovers show excerpts from your drafts. This tool does
not retrieve legislation, verify citations or provide legal advice. All four
[sample documents](samples/) are fictional.

## Try it in VS Code

On Linux x64 with glibc, install [Blood 0.0.26](https://github.com/anomalyco/blood/releases/tag/v0.0.26),
Clang 16 or later, Git, Node.js 24 with npm and desktop VS Code 1.91 or later.
Run these commands from the repository root.

```sh
scripts/package-vsix.sh
code --install-extension "$PWD/dist/heme-law-linux-x64.vsix"
code --new-window samples/*.uslaw samples/*.jplaw
```

The script checks the Blood dependency lock, builds the native server,
installs the locked client dependencies and creates a local Linux x64 VSIX.
The build needs network access on a cold cache. The installed extension
uses its bundled executable and works offline. It only selects local files
in the two draft languages and supports
[Restricted Mode](https://code.visualstudio.com/api/extension-guides/workspace-trust).
Its executable and working directory are fixed inside the extension.

1. In [observatory.uslaw](samples/observatory.uslaw), hover over
   `§ 102a-2(a)(1)` after the planet emoji. Press **F12** on
   `98 U.S.C. § 101` to open the comet log in [station.uslaw](samples/station.uslaw).
2. In [chart.jplaw](samples/chart.jplaw), press **F12** on `第１２条の２第一項`
   to reach `第十二条の二`. Use **Shift+F12** there to see uses, including
   the citation in [lantern.jplaw](samples/lantern.jplaw).
3. Open **Outline** or press **Ctrl+Shift+O** to browse headings. Type
   `§` or `第` in a new sentence for suggestions. **Ctrl+Space** also
   works after a partial citation such as `第１２条の`.
4. Add `第１２条の２　重複。` to the chart. The Problems panel flags the
   duplicate number. Undo the edit to clear it.

## Write a draft

Use one title or act per file. A first nonblank line identifies it.
The Japanese `法令名：` header is a convention for this tool. The header
is optional for navigation within a single document.

| Form | US Code draft | Japanese statute draft |
| --- | --- | --- |
| Filename and language ID | `.uslaw` · `uslaw` | `.jplaw` · `jplaw` |
| Optional header | `Title 99` or `TITLE 99—Sky maps` | `法令名：星舟法` or `法令名: 星舟法` |
| Line-leading heading | `§ 102a–2. Moon maps` | `第十二条の二　星図を用意する。` |
| Same title or act | `§102a-2(a)(1)`, `section 101 of this title` | `第１２条の２第一項第二号` |
| Another title or act | `98 U.S.C. § 101`, `98 USC 101`, `section 101 of title 98` | `「星灯法」第二条` or `星灯法第二条` |

- US headings require a period, whitespace and a caption. Letter suffixes
  retain case. Hyphens and en dashes match in section numbers. A pinpoint
  such as `(a)(1)` navigates to its containing section. Spaced initials
  (`98 U. S. C. § 101`), `98 U.S. Code § 101` and `98 U.S.C. Sec. 101`
  also work. Prefer a title number or a clear lead-in such as `See § 101`.
  The scanner skips unfamiliar sources immediately before a section sign
  and citations to appendices, dated editions before the sign and regulations.
- Japanese headings require whitespace before the body. A preceding
  `（見出し）` line supplies the caption. ASCII, full-width and common kanji
  numerals through `万` normalize to positive numbers of up to eight digits.
  Repeated branches such as `第十条の二の三` keep their own identity.
  Paragraph and item numbers navigate to their containing article.
  Put act names containing particles or punctuation in `「」` for exact matching.
- Unqualified references stay in the same file without a header. Otherwise
  they can reach any open file with the same title number or exact act name.
  Explicit citations can reach a named draft from an unnamed file. Leave all
  relevant drafts open. Missing targets stay silent because excerpts are common.
- Repeated headings in one file produce a warning. When multiple named drafts
  define the same number, each gets an informational notice. Definition lists
  every candidate. References group uses by the number and scope, without
  choosing an edition. Editing, closing or invalidating a draft refreshes
  affected diagnostics.

### Scope and sources

The grammar is intentionally narrow. Tables of contents, amendments, multiple
acts in one file, section lists and ranges, ambiguous prose, relative forms
such as `前条`, unrecognized law names, state law and regulations can be
missed or misread. There is no edition history or lookup outside the open
documents. Suggestions use the original heading spelling and show up to
100 distinct numbers at once.

The [Office of the Law Revision Counsel's detailed guide](https://uscode.house.gov/detailed_guide.html)
describes title and section organization, bracketed citations and references
to other titles. Its [section display](https://uscode.house.gov/us/usc/119-154/t2/s285/)
illustrates the US heading format. The Supreme Court's
[Lindke opinion](https://www.supremecourt.gov/opinions/23pdf/601us1r08_a8cf.pdf#page=8)
shows spaced initials. [GovInfo's CFR title 5](https://www.govinfo.gov/content/pkg/CFR-2026-title5-vol1/xhtml/CFR-2026-title5-vol1.html)
illustrates why a title and section number alone can be ambiguous.
Japan's [e-Gov Civil Code display](https://laws.e-gov.go.jp/law/129AC0000000089?occasion_date=20250401)
illustrates article captions, kanji numbers and branches. These are format
references. The extension distributes no statutory text.

## Development and tests

Use a development window to run the extension from source without installing
the VSIX. Reload the window after rebuilding.

```sh
scripts/setup.sh
code --extensionDevelopmentPath="$PWD/editors/vscode" samples/*.uslaw samples/*.jplaw
```

The standalone `./heme-law-lsp` binary speaks LSP over stdio. Other clients
can use the language IDs in the table. The extension launches a copy at the
fixed path `editors/vscode/bin/heme-law-lsp`. All parsing, indexing, provider
logic and sibling unit tests live in [src/](src/) in Blood.

```sh
blood check --frozen
blood test --frozen
blood test --frozen --asan
blood test --frozen -k 'Partial citations' --fuzz 1024
blood lint --frozen
scripts/test-vscode.sh
scripts/package-vsix.sh
scripts/test-vscode.sh dist/heme-law-linux-x64.vsix
```

The editor tests use a temporary VS Code profile and disposable copies of
the samples. They require GNU `timeout`, `xvfb-run` with `xauth` on headless
Linux and `unzip` for the VSIX test. Set `VSCODE_BIN` to a local Code
executable if `code` is absent from PATH. The VSIX test puts the unpacked
extension in the disposable profile's extensions directory, checks the
executable against the build and runs it as an installed extension.
A separate test driver with just a manifest gets the development path. Both runs
verify automatic activation on a draft and check that the workspace
remains in Restricted Mode.

### Heme feedback

Heme applies incremental changes in order and negotiates UTF-8, UTF-16 or
UTF-32 positions. The service rebuilds the changed document's index and
only refreshes peers when its set of shared headings changes. The removal
callback clears stale conflicts on close or loss of synchronization. Three framework
additions would simplify this server.

- Expose the edited line spans alongside the committed snapshot to reuse
  unaffected entries in long drafts.
- Let diagnostics attach related locations so duplicate numbers can link
  directly to the first heading.
- Offer a line-prefix view at a position for completion providers that
  need UTF-8 bytes before the cursor.
