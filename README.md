# Heme Law

> **The US and Japanese tools now ship separately.** Choose [Heme US Law](https://github.com/Ameyanagi/heme-us-law-lsp) for `.uslaw` drafts or [Heme JP Law](https://github.com/Ameyanagi/heme-jp-law-lsp) for `.jplaw` drafts. You can install either extension or both.
>
> Disable or uninstall `heme-local.heme-law` before installing its successors to avoid duplicate results. Reload VS Code. The language IDs `uslaw` and `jplaw` are unchanged. Existing drafts need no conversion.
>
> 米国向けと日本向けの拡張機能を分けました。旧版を無効化してから、必要な方をインストールしてください。両方を併用できます。

## Previous combined version

Navigate **US Code sections** and **Japanese statute articles** in open
plain-text drafts. `lawls` is an experimental [Heme](https://github.com/Ameyanagi/heme-lsp)
language server written in Blood. The included VS Code extension launches
one local server for US Code and Japanese statute drafts, including
unsaved tabs.

The server reads editor snapshots over standard I/O. It has no filesystem or
network capability. Hovers show excerpts from your drafts. This tool does
not retrieve legislation, verify citations or provide legal advice. All
[sample documents](samples/) are fictional.

## Try it in VS Code

On Linux x64 with glibc, install [Blood 0.0.26](https://github.com/anomalyco/blood/releases/tag/v0.0.26),
Clang 16 or later, Git, Node.js 24 with npm and desktop VS Code 1.91 or later.
Run these commands from the repository root.

```sh
scripts/package-vsix.sh
code --install-extension "$PWD/dist/heme-law-linux-x64.vsix"
code --new-window
```

The script checks the Blood dependency lock, builds the native server,
installs the locked client dependencies and creates a local Linux x64 VSIX.
The build needs network access on a cold cache. The installed extension
uses its bundled executable and works offline. It supports
[Restricted Mode](https://code.visualstudio.com/api/extension-guides/workspace-trust).
Its executable and working directory are fixed inside the extension.

### Start without creating a file

Press **Ctrl+Shift+P** and run **Heme Law: Open US Example** or
**Heme Law: Open Japanese Example**. In a Japanese interface the commands
are **米国法典の例を開く** and **日本法令の例を開く**. Each command opens
two unsaved copies of the bundled fictional drafts. It leaves the
referring draft active. Keep both tabs open to navigate between them.
Close the examples before opening another copy of the same material.

To use your own text, create a new tab or open a local file, then press
**Ctrl+K M** and choose **US Code draft** or **Japanese statute draft**.
Files ending in `.uslaw` and `.jplaw` select the modes automatically.
Ordinary `.txt` files stay in their existing mode until you choose one.
Only `file` and `untitled` documents in these modes are sent to the server.
The language status in VS Code shows whether Heme Law is active and
explains its local scope. If startup fails, check **Output → Heme Law**.
Diagnostic messages, hovers and suggestion details follow the drafting
language. You can work in Japanese with an English editor or vice versa.

Text wraps in both modes. The Japanese mode allows ordinary Japanese
characters and the full-width space U+3000 in Restricted Mode. Invisible
and ambiguous character warnings remain enabled. These defaults apply
only to the drafting modes. The language configurations also define
citation word boundaries and matching brackets.

### Explore the examples

Use the two example commands above, or open the [sample files](samples/)
directly. The supplementary example in step 5 is a separate file.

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
5. In [supplements.jplaw](samples/supplements.jplaw), expand the two
   supplementary blocks in Outline. Hover over `第一条` in `附則第一条`
   above the blocks. Both supplements contain that number. Try **F12**
   on `第二条` in `附則第二条` to reach its unique heading.

**F12** and **Shift+F12** work on a citation or immediately after it.
Where two citations touch, the one under the caret takes precedence.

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
  retain case. ASCII hyphens, nonbreaking hyphens and en dashes match in
  section numbers. A pinpoint
  such as `(a)(1)` navigates to its containing section. Spaced initials
  (`98 U. S. C. § 101`), `98 U.S. Code § 101` and `98 U.S.C. Sec. 101`
  also work. Prefer a title number or a clear lead-in such as `See § 101`.
  A reference such as `section 101 of this title` needs a similarly clear
  lead-in when it occurs mid-sentence. The scanner skips unfamiliar
  sources immediately before a section sign
  and citations to appendices, dated editions before the sign and regulations.
  In `98 U.S.C. § 101 et seq. and § 102`, both written signs refer to
  title 98. The server does not expand `et seq.` or identify an edition
  from a note like `(Supp. V)`. A title followed by a parenthetical
  jurisdiction, such as `section 10 of title 40 (California)`, is skipped.
  Two explicit titles on the same citation must agree.
- Japanese headings require whitespace before the body. A preceding
  `（見出し）` line supplies the caption. ASCII, full-width and common kanji
  numerals through `万` normalize to positive numbers of up to eight digits.
  Repeated branches such as `第十条の二の三` keep their own identity.
  `第十三条ノ二` and `第１３条の２` match. A fraction such as `の三分の一`
  stays outside the number.
  Paragraph and item numbers navigate to their containing article.
  Put act names containing particles or punctuation in `「」` for exact matching.
  A recognized law number between the name and the article, as in
  `星舟法（令和八年法律第九十九号）第十二条ノ二`, is skipped. The name
  selects the draft. The number and date do not select an edition.
  In `星灯法第一条（第三項を除く。）及び第二条`, both article numbers
  refer to 星灯法. The full stop inside the note leaves the list intact.
  Short captions, paragraph numbers and connectors such as `若しくは` and
  `まで及び` can occur between articles. `本則` and `附則` change the
  part. A new name or a sentence break ends the association. `本法` and
  `この法律` name the local act explicitly. For relative names such as
  `同法` and `同令`, hover explains why the server cannot identify the act.
  Words such as `第一条件` and `第二条約` do not create article links.
  An unexplained noun before a bare article can indicate another document
  or edition. The scanner therefore skips forms such as `契約書第一条`
  and `改正前の第一条`. A local reference after a short label can also
  be missed. Use punctuation such as `参照：第一条` or name the act explicitly.
- An act name, a US title qualifier or a joined list can continue onto
  the next physical line. For example, break after `星灯法第一条及び` or
  `98 U.S.C. § 101,` and the following article or section still belongs
  to the named draft. A wrapped citation stays out of Outline. Unfinished
  source names, unexplained kanji nouns and unknown connectors can also
  prevent a genuine heading from being recognized. Leave a blank line
  before an independent heading to reset the context.
- Unqualified references stay in the same file without a header. Otherwise
  they can reach any open file with the same title number or exact act name.
  Explicit citations can reach a named draft from an unnamed file. Leave all
  relevant drafts open.

### Read a citation or compare drafts

Hover over a recognized citation to see whether its heading is in this
draft or another open draft. If the heading is missing, the hover suggests
what to check or which title or act to open. Excerpts are common, so
missing targets do not produce warnings. A citation the scanner skips
has no hover.

The Problems panel distinguishes two situations.

- A repeated heading within one numbering sequence produces a warning
  (`duplicate-heading`) with a link to the first heading in that sequence.
- When open drafts of the same title or act share main-body numbers, each
  affected draft gets one informational notice (`ambiguous-heading`) at
  the first shared heading. It counts distinct shared numbers and links
  to one matching heading in another open draft. **F12** on a shared
  heading lists all its candidates. **Shift+F12** groups uses by number
  and scope without choosing an edition.

For example, in the US pair change the first line of the station draft
from `Title 98` to `Title 99`, leaving the caption intact. Both drafts
now share § 101. Undo the edit to clear the notices.

### Japanese supplementary provisions

Begin a new supplementary block with a separate `附則` or `附　則` line.
An optional date or label can follow in parentheses, including a final `抄`.
Each block starts its own numbering sequence, even when several open drafts
name the same act. A line beginning `附則第一条` is a citation.

Inside a block, `第一条` and `附則第一条` refer only to that block.
Use `本則第一条` for the main text. Outside a block, `附則第一条` or
`星灯法附則第一条` can navigate only if a single matching supplementary
heading is open. Ambiguous numbers are omitted from suggestions. Hover
reports the ambiguity and navigation leaves the choice unresolved.

In `附則（令和五年法律第一号）第一条` the written law number must match
the number on an open supplementary block of the same act, even if the
citation occurs in a different block. The era, year, instrument and
serial inside the parentheses must match exactly. The combination of
law number and article must identify one heading. Missing or ambiguous
matches stay unresolved. This compares draft labels only.

### Scope and sources

The grammar is intentionally narrow. Tables of contents, amendments, multiple
acts in one file, lists with omitted section signs, ranges, ambiguous prose, relative forms
such as `前条`, unrecognized law names, state law and regulations can be
missed or misread. There is no edition history or lookup outside the open
documents. Unknown connectors or authorities can suppress navigation.
Suggestions use the original heading spelling and show up to
100 distinct numbers at once. Completing inside a citation replaces its
whole identifier while preserving a following pinpoint, paragraph or item.

The [Office of the Law Revision Counsel's detailed guide](https://uscode.house.gov/detailed_guide.html)
describes title and section organization, bracketed citations and references
to other titles. Its [section display](https://uscode.house.gov/us/usc/119-154/t2/s285/)
illustrates the US heading format. The Supreme Court's
[Lindke opinion](https://www.supremecourt.gov/opinions/23pdf/601us1r08_a8cf.pdf#page=8)
shows spaced initials. The House [Popular Name Tool](https://uscode.house.gov/popularnames/popularnames.html)
shows `et seq.` and public law citations alongside Code references.
[GovInfo's CFR title 5](https://www.govinfo.gov/content/pkg/CFR-2026-title5-vol1/xhtml/CFR-2026-title5-vol1.html)
illustrates why a title and section number alone can be ambiguous.
Japan's [e-Gov Civil Code display](https://laws.e-gov.go.jp/law/129AC0000000089?occasion_date=20250401)
illustrates article captions, kanji numbers and branches. Its
[historical text](https://laws.e-gov.go.jp/law/129AC0000000089?occasion_date=20180905)
includes `ノ` in branch references. These e-Gov examples show
[article lists with intervening paragraphs](https://laws.e-gov.go.jp/law/347AC0000000057?occasion_date=20260515)
and [ministry ordinance numbers](https://laws.e-gov.go.jp/law/347M50002000039?article=12).
This [Japanese House of Representatives bill](https://www.shugiin.go.jp/internet/itdb_gian.nsf/html/gian/honbun/houan/g18909064.htm)
illustrates exclusions in parentheses and references using `同法`.
The [e-Gov guide to statutory structure](https://laws.e-gov.go.jp/docs/law-data-basic/8ebd8bc-law-structure-and-xml/)
distinguishes the main body and supplementary provisions. These are format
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
blood test --frozen --engine vm
blood test --frozen --engine native
blood test --frozen --release
blood test --frozen --asan
blood test --frozen --ubsan
blood test --frozen -k 'Partial citations' -k 'Completion ranges' -k 'Incremental indices' --fuzz 256
blood lint --frozen
scripts/test-vscode.sh
scripts/package-vsix.sh
scripts/test-vscode.sh dist/heme-law-linux-x64.vsix
```

The editor tests use a temporary VS Code profile and disposable copies of
the samples. They require GNU `timeout`, `xvfb-run` with `xauth` on headless
Linux and the VS Code CLI for the VSIX test. Set `VSCODE_BIN` to a local Code
executable or its `bin/code` launcher if `code` is absent from PATH. The test
installs the VSIX in the disposable profile with the CLI, checks the
executable against the build and runs it as an installed extension.
A separate test driver with just a manifest gets the development path.
Each run uses fresh profiles for command and file activation. Tests
cover the unsaved examples, switching languages without a text edit,
scoped defaults, moving cross-document links and excluding unrelated
documents. They verify that the profile settings file stays unchanged.
The workspace stays in Restricted Mode throughout.

### Using Heme

Heme applies edits in order and negotiates UTF-8, UTF-16 or UTF-32
positions. Completion borrows the resolved line prefix from Heme.
On a change, `Document.changes_since` compares the committed document
with `Context.previous`. The server rescans the changed lines and the
next line, which can depend on a caption or a wrapped qualifier. If the
last citation on that line changes, the scan continues until the next
line would see the same authority, part, law number and citation endpoint
as before. When line or citation counts change, the index shifts the
remaining positions. Byte-identical changes reuse the whole index.

Changing the first nonblank line, crossing a supplement marker or
changing the sequence of heading keys triggers a full scan. Opening
a draft and recovering from a lost edit also start with a full scan.
The server recomputes conflicts for a title or act when the set of
named headings changes. For clients supporting related information,
it also tracks one outgoing link per affected draft. When the numbers
stay the same but a heading moves or changes width, only peers linked
to a changed range need a new publication. Closing or invalidating a
draft removes its links and updates remaining drafts.

The [language tests](src/messages_tests.blood) use Heme's `TestClient`
to open unsaved drafts, change the editor locale and check hover and
completion results. The [diagnostic tests](src/diagnostics_tests.blood)
also use independent JSON-RPC fixtures for minimal client capabilities,
edits and invalidation. The [incremental tests](src/incremental_tests.blood)
compare the index after each randomized edit with a fresh scan and
diagnostic messages byte for byte against a server that always rebuilds.

The [four-draft test](src/linked_model_tests.blood) generates small
Japanese drafts in memory. It keeps the latest diagnostics for each tab
and checks the counts, document versions and link destinations after
every open, edit and close. It derives the expected positions from the
generated layout independently of the scanner. A normal test run uses
eight seeds with twelve events each. For a longer run covering 196,608
events across UTF-8, UTF-16 and UTF-32, use the native engine.

```sh
blood test --frozen --engine native -k 'Four drafts' --seeds 16384
```

### Measure edits

Run `blood bench --frozen --samples 21 --warmup-ms 250 --min-ms 60`.
The [Blood benchmarks](bench/edits.blood) open synthetic drafts with
1,200 headings and 4,801 lines. Each pair sends identical ranged edits
through Heme in memory. Compare `_edits` with `_full` for one-line
changes in each language and for inserting and removing a Japanese line
with an extra citation. The `jp_linked` pair opens two copies sharing
all 1,200 numbers, with diagnostic links enabled. A body edit in that
pair leaves both link targets in place. Timings include document updates
and diagnostic publication. Initial indexing, transport and VS Code
rendering are outside the timer. Snapshot comparison and shifting later
entries can still cost time proportional to the document size.

## License

You may use the original code under either the [MIT License](LICENSE-MIT) or the [Apache License, Version 2.0](LICENSE-APACHE), at your option. The SPDX expression is `MIT OR Apache-2.0`. Third-party components retain their own licenses. See [third-party notices](THIRD-PARTY-NOTICES.md).
