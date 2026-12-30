# Heme Law

Press **Ctrl+Shift+P** and run **Heme Law: Open US Example** or
**Heme Law: Open Japanese Example**. Each opens two fictional drafts in
unsaved tabs. The active draft cites the other one. Keep both tabs open.

**米国法典の例を開く** または **日本法令の例を開く** を実行すると、
架空の草稿が未保存のタブで二つ開きます。参照先に移動するには、
両方のタブを開いたまま条文番号の上で **F12** を押してください。

Open a local `.uslaw` or `.jplaw` file, or use **Ctrl+K M** to select
**US Code draft** or **Japanese statute draft** in a local file or an
unsaved tab. Plain text stays quiet by default. Use **F12** on a citation,
**Shift+F12** for references or **Ctrl+Shift+O** for the outline. Type
`§` or `第` for suggestions.

Both modes wrap text. Japanese mode allows Japanese text and full-width
spaces while retaining invisible character warnings. The language status
shows the state of the bundled Linux x64 server in Restricted Mode.
Check **Output → Heme Law** for startup errors.

Use a first line such as `Title 99` or `法令名：星舟法` to share headings
between open files. Example headings are `§ 10. Sky maps` and `第十条　星図。`.
Without a header, unqualified references stay in the same document.
Each Japanese `附則` heading starts a new supplementary block in Outline
with independent article numbering.

The server works offline with your open text. It cannot establish the law,
retrieve official text, check validity or provide legal advice.

See the [project guide](https://github.com/Ameyanagi/heme-law-lsp#readme)
for supported citation forms, limitations and fictional examples.
