const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const path = require('node:path')
const vscode = require('vscode')

async function open(file, language) {
  const doc = await vscode.workspace.openTextDocument(path.join(process.env.LAWLS_TEST_FILES, file))
  assert.equal(doc.languageId, language)
  await vscode.window.showTextDocument(doc, { preview: false })
  return doc
}

function at(doc, fragment) {
  const offset = doc.getText().indexOf(fragment)
  assert.notEqual(offset, -1, `Missing ${fragment} in ${doc.fileName}`)
  return doc.positionAt(offset)
}

function ask(kind, doc, fragment) {
  const positions = fragment ? [at(doc, fragment)] : []
  return vscode.commands.executeCommand('vscode.execute' + kind + 'Provider', doc.uri, ...positions)
}

async function definition(doc, fragment, target, expected, offset = 0) {
  const point = doc.positionAt(doc.offsetAt(at(doc, fragment)) + offset)
  const matches = await vscode.commands.executeCommand('vscode.executeDefinitionProvider', doc.uri, point)
  assert.equal(matches.length, 1, fragment)
  const hit = matches[0]
  assert.equal((hit.targetUri || hit.uri).toString(), target.uri.toString())
  assert.equal(target.getText(hit.targetSelectionRange || hit.range), expected)
}

async function hover(doc, fragment, expected) {
  const hovers = await ask('Hover', doc, fragment)
  const hit = hovers.find(h => h.contents.some(item => item.value.replaceAll('&nbsp;', ' ').includes(expected)))
  assert.ok(hit, `No hover containing ${expected}. Got ${JSON.stringify(hovers.map(h => h.contents.map(item => item.value)))}`)
  assert.equal(doc.getText(hit.range), fragment)
}

async function references(doc, fragment, source, expected) {
  const matches = await ask('Reference', doc, fragment)
  assert.ok(matches.some(m => m.uri.toString() === source.uri.toString() &&
    source.getText(m.range) === expected), `Missing reference ${expected}`)
}

async function outline(doc, labels) {
  const symbols = (await ask('DocumentSymbol', doc)) ?? []
  assert.deepEqual(symbols.map(s => s.name), labels)
  assert.deepEqual(symbols.map(s => doc.getText(s.selectionRange)), labels)
}

async function diagnostics(doc, code, expected, ready = () => true) {
  for (let i = 0; i < 100; i++) {
    const items = vscode.languages.getDiagnostics(doc.uri).filter(d => d.source === 'lawls')
    if (items.length === 0 && !code) return
    if (items.length === 1 && items[0].code === code &&
        (!expected || doc.getText(items[0].range) === expected) && ready(items[0])) return items[0]
    await new Promise(resolve => setTimeout(resolve, 75))
  }
  assert.fail(`Expected ${code || 'no diagnostics'} for ${doc.fileName}`)
}

async function replace(doc, text, replacement) {
  const start = at(doc, text)
  const end = doc.positionAt(doc.offsetAt(start) + text.length)
  const edit = new vscode.WorkspaceEdit()
  edit.replace(doc.uri, new vscode.Range(start, end), replacement)
  assert.ok(await vscode.workspace.applyEdit(edit))
}

async function append(doc, suffix) {
  const edit = new vscode.WorkspaceEdit()
  edit.insert(doc.uri, doc.positionAt(doc.getText().length), suffix)
  assert.ok(await vscode.workspace.applyEdit(edit))
}

// Apply the provider's exact edit inside VS Code and check the entire
// document, including the suffix after a cursor in the middle of a token.
async function complete(doc, before, after, expected, keep = '') {
  await append(doc, '\n🪐 ' + before + after)
  const original = doc.getText()
  const cursor = doc.positionAt(original.length - after.length)
  const result = await vscode.commands.executeCommand('vscode.executeCompletionItemProvider', doc.uri, cursor)
  const item = result.items.find(i => i.label === expected)
  assert.ok(item, `No completion for ${expected}`)
  const replaced = item.range?.replacing || item.range
  assert.equal(doc.getText(replaced), before + after.slice(0, after.length - keep.length))
  assert.equal(item.insertText, expected)
  const edit = new vscode.WorkspaceEdit()
  edit.replace(doc.uri, replaced, item.insertText)
  assert.ok(await vscode.workspace.applyEdit(edit))
  assert.equal(doc.getText(), original.slice(0, -before.length - after.length) + expected + keep)
}

const examples = {
  uslaw: {
    command: 'heme-law.openUSExample', files: ['observatory.uslaw', 'station.uslaw'],
    citation: '98 U.S.C. § 101', heading: '§ 101', labels: ['§ 101', '§ 102a–2'],
    word: '§ 102a-2(a)(1)', pair: '(a)', notes: 'notes-us.txt'
  },
  jplaw: {
    command: 'heme-law.openJPExample', files: ['chart.jplaw', 'lantern.jplaw'],
    citation: '第二条', heading: '第二条', labels: ['第一条', '第十二条の二'],
    word: '第１２条の２第一項', pair: '「星灯法」', notes: 'notes.txt'
  }
}

function settings(doc) {
  const editor = vscode.workspace.getConfiguration('editor', doc)
  return {
    wrap: editor.get('wordWrap'),
    unicode: editor.get('unicodeHighlight')
  }
}

async function closeUntitled(doc) {
  assert.ok(doc.isUntitled)
  await vscode.window.showTextDocument(doc, { preview: false })
  await vscode.commands.executeCommand('workbench.action.revertAndCloseActiveEditor')
  for (let i = 0; i < 100 && !doc.isClosed; i++) await new Promise(resolve => setTimeout(resolve, 30))
  assert.ok(doc.isClosed, 'the temporary example must close')
}

async function checkCommands(extension) {
  const labels = async file => JSON.parse(await fs.readFile(path.join(extension.extensionPath, file), 'utf8'))
  const standard = await labels('package.nls.json')
  const japanese = await labels('package.nls.ja.json')
  assert.deepEqual(Object.keys(standard).sort(), Object.keys(japanese).sort())
  const commands = extension.packageJSON.contributes.commands
  for (const { command } of Object.values(examples)) {
    const item = commands.find(c => c.command === command)
    assert.equal(item.category, 'Heme Law')
    const key = command.replace('heme-law.', 'command.')
    const label = typeof item.title === 'string' ? item.title : item.title.value
    assert.ok([standard[key], japanese[key]].includes(label))
    assert.match(japanese[key], /例を開く/)
  }
}

async function jumpToBracket(doc, pair) {
  const editor = vscode.window.activeTextEditor
  const start = at(doc, pair)
  editor.selection = new vscode.Selection(start, start)
  await vscode.commands.executeCommand('editor.action.jumpToBracket')
  const end = doc.offsetAt(start) + pair.length
  for (let i = 0; i < 50; i++) {
    const cursor = doc.offsetAt(editor.selection.active)
    if (cursor === end || cursor === end - 1) return
    await new Promise(resolve => setTimeout(resolve, 20))
  }
  assert.fail(`Go to Bracket did not recognize ${pair}`)
}

async function tryExample(language, other) {
  const { command, files, citation, heading, labels, word } = examples[language]
  const texts = await Promise.all(files.map(name => fs.readFile(path.join(process.env.LAWLS_TEST_FILES, name), 'utf8')))
  const before = new Set(vscode.workspace.textDocuments)
  await vscode.commands.executeCommand(command, other.uri)
  const created = vscode.workspace.textDocuments.filter(doc => doc.isUntitled && !before.has(doc))
  assert.equal(created.length, 2)
  for (const draft of created) {
    assert.equal(draft.languageId, language)
    assert.ok(draft.isDirty)
  }
  const [source, target] = texts.map(text => created.find(doc => doc.getText() === text))
  assert.ok(source && target, 'open exact copies of both packaged samples')
  assert.equal(vscode.window.activeTextEditor?.document, source)
  await outline(source, labels)
  await definition(source, citation, target, heading)
  await hover(source, citation, language === 'jplaw' ? '別の草稿' : 'Another open draft')
  await references(target, heading, source, citation)
  const point = at(source, word).translate(0, 3)
  assert.equal(source.getText(source.getWordRangeAtPosition(point)), word)
  await jumpToBracket(source, examples[language].pair)
  const { wrap, unicode } = settings(source)
  assert.equal(wrap, 'on')
  assert.equal(unicode.invisibleCharacters, true)
  assert.equal(unicode.ambiguousCharacters, true)
  assert.notEqual(unicode.allowedCharacters['\u200b'], true)
  if (language === 'jplaw') {
    assert.equal(unicode.nonBasicASCII, false)
    assert.equal(unicode.allowedCharacters['　'], true)
    assert.equal(unicode.allowedLocales.ja, true)
  } else {
    assert.equal(unicode.nonBasicASCII, settings(other).unicode.nonBasicASCII)
    assert.notEqual(unicode.allowedCharacters['　'], true)
  }
  await closeUntitled(target)
  assert.equal((await ask('Definition', source, citation)).length, 0)
  await hover(source, citation, language === 'jplaw' ? '法令名：星灯法' : 'Title 98')
  await diagnostics(source)
  await closeUntitled(source)
}

async function linkedDrafts() {
  const create = async body => {
    const doc = await vscode.workspace.openTextDocument({ language: 'jplaw', content: '法令名：星空法\n' + body })
    await vscode.window.showTextDocument(doc, { preview: false })
    return doc
  }
  const source = await create('第一条　星。\n第二条　空。\n第一条を参照。')
  const peer = await create('第１条　月。\n第二条　夜。')
  const notice = await diagnostics(source, 'ambiguous-heading', '第一条')
  assert.equal(notice.severity, vscode.DiagnosticSeverity.Information)
  assert.match(notice.message, /2件/)
  assert.equal(notice.relatedInformation?.length, 1)
  const link = notice.relatedInformation[0]
  assert.match(link.message, /別の草稿/)
  assert.equal(link.location.uri.toString(), peer.uri.toString())
  assert.equal(peer.getText(link.location.range), '第１条')
  await hover(source, '第一条', '2件')

  await replace(peer, '第１条', '（夜空）\n第０１条')
  const moved = await diagnostics(source, 'ambiguous-heading', '第一条',
    item => item.relatedInformation?.[0]?.location.range.start.line === 2)
  assert.equal(peer.getText(moved.relatedInformation[0].location.range), '第０１条')
  await closeUntitled(peer)
  await diagnostics(source)
  await hover(source, '第一条', 'この草稿')
  await closeUntitled(source)
}

async function checkAuthority(language) {
  const japanese = language === 'jplaw'
  const create = async content => {
    const doc = await vscode.workspace.openTextDocument({ language, content })
    await vscode.window.showTextDocument(doc, { preview: false })
    return doc
  }
  const target = await create(japanese
    ? '法令名：星灯法\n第一条　点灯。\n第二条　灯火。'
    : 'Title 98\n§ 101. Origin\n§ 102. Remote')
  const heading = japanese ? '第２条' : '§102'
  const header = japanese ? '法令名：星舟法\n第２条　星舟。\n' : 'Title 99\n§102. Local\n'
  const citation = japanese ? '第二条' : '§ 102'
  const detail = japanese ? '灯火。' : 'Remote'
  const leads = japanese
    ? ['星灯法第一条（第三項を除く。）及び', '手続は、星灯法\n', '星灯法第一条及び\n']
    : ['98 U.S.C. § 101 et seq. and ', '98 U.S.C. § 101 (Supp. V) and ', '98 U.S.C. § 101,\n']
  const rejected = japanese ? '手続は、契約書\n' : 'Pub. L. 110-5,\n'
  let prefix = leads[0]
  const source = await create(header + prefix + citation + (japanese ? 'を参照。' : '. Stat text'))
  const suggestions = async () => {
    const caret = at(source, citation).translate(0, citation.length - 1)
    const result = await vscode.commands.executeCommand('vscode.executeCompletionItemProvider', source.uri, caret)
    return result.items.filter(item => item.kind === vscode.CompletionItemKind.Reference)
  }
  for (const next of leads) {
    if (next !== prefix) await replace(source, prefix, next)
    prefix = next
    await definition(source, citation, target, citation)
    await references(target, citation, source, citation)
    await hover(source, citation, detail)
    const items = await suggestions()
    assert.ok(items.some(item => item.label === citation && item.detail === detail))
    assert.ok(items.every(item => item.label !== heading))
  }
  await replace(source, prefix, rejected)
  assert.equal((await ask('Definition', source, citation)).length, 0)
  assert.equal((await ask('Reference', source, citation)).length, 0)
  assert.equal((await suggestions()).length, 0)
  await outline(source, [heading])
  await diagnostics(source)
  if (japanese) {
    await append(source, '\n同法第０２条を参照。')
    await hover(source, '第０２条', '法令名を明記')
    assert.equal((await ask('Definition', source, '第０２条')).length, 0)
  }
  await closeUntitled(source)
  await closeUntitled(target)
}

async function tryLanguagePicker(language) {
  const { notes, labels } = examples[language]
  const plain = await open(notes, 'plaintext')
  await outline(plain, [])
  const text = plain.getText()
  const draft = await vscode.languages.setTextDocumentLanguage(plain, language)
  await outline(draft, labels)
  const restored = await vscode.languages.setTextDocumentLanguage(draft, 'plaintext')
  await outline(restored, [])
  assert.equal(restored.getText(), text)
  assert.equal(await fs.readFile(restored.uri.fsPath, 'utf8'), text)

  const scratch = await vscode.workspace.openTextDocument({ language: 'plaintext', content: text })
  const typed = await vscode.languages.setTextDocumentLanguage(scratch, language)
  await vscode.window.showTextDocument(typed, { preview: false })
  await outline(typed, labels)
  await append(typed, language === 'jplaw' ? '\n第１条　再掲。' : '\n§ 101. Repeated')
  await diagnostics(typed, 'duplicate-heading')
  await closeUntitled(typed)
}

async function switchModes(doc) {
  const original = doc.getText()
  for (const [language, label] of [['uslaw', '§ 31'], ['jplaw', '第一条']]) {
    doc = await vscode.languages.setTextDocumentLanguage(doc, language)
    await vscode.window.showTextDocument(doc, { preview: false })
    await diagnostics(doc, 'duplicate-heading', label)
    await outline(doc, [label, label])
  }
  doc = await vscode.languages.setTextDocumentLanguage(doc, 'plaintext')
  await diagnostics(doc)
  await outline(doc, [])
  assert.equal(doc.getText(), original)
  if (doc.isUntitled) await closeUntitled(doc)
}

async function exampleSuite(first, plain) {
  const initial = settings(plain)
  const languages = first === 'uslaw' ? ['uslaw', 'jplaw'] : ['jplaw', 'uslaw']
  for (const language of languages) await tryExample(language, plain)
  for (const language of languages) await checkAuthority(language)
  await linkedDrafts()
  assert.deepEqual(settings(plain), initial, 'example commands must leave plaintext settings unchanged')
  for (const language of languages) await tryLanguagePicker(language)
  const mixed = await open('mixed.txt', 'plaintext')
  await switchModes(mixed)
  await switchModes(await vscode.workspace.openTextDocument({ language: 'plaintext', content: mixed.getText() }))
  const provider = vscode.workspace.registerTextDocumentContentProvider('law-test', {
    provideTextDocumentContent: () => 'Title 99\n§ 101. A virtual document'
  })
  try {
    const virtual = await vscode.workspace.openTextDocument(vscode.Uri.parse('law-test:/local.uslaw'))
    assert.equal(virtual.languageId, 'uslaw')
    await outline(virtual, [])
  } finally {
    provider.dispose()
  }
  assert.equal(vscode.workspace.isTrusted, false)
  console.log('Heme Law passed cold commands, authority changes, linked notices, language switching and scoped settings')
}

exports.run = async function () {
  assert.equal(vscode.workspace.workspaceFolders?.[0].uri.fsPath, process.env.LAWLS_TEST_FILES)
  assert.equal(vscode.workspace.isTrusted, false, 'exercise the extension in Restricted Mode')
  const ext = vscode.extensions.getExtension('heme-local.heme-law')
  assert.ok(ext, 'the isolated profile must discover Heme Law')
  assert.equal(ext.extensionPath, process.env.LAWLS_TEST_EXTENSION)
  assert.equal(ext.packageJSON.capabilities?.untrustedWorkspaces?.supported, true)
  const plain = await open('notes.txt', 'plaintext')
  assert.equal(ext.isActive, false)
  const first = process.env.LAWLS_FIRST_LANGUAGE
  if (process.env.LAWLS_SUITE === 'examples') {
    await checkCommands(ext)
    await exampleSuite(first, plain)
    return
  }
  const initial = first === 'uslaw'
    ? await open('observatory.uslaw', first)
    : await open('chart.jplaw', first)
  for (let i = 0; i < 100 && !ext.isActive; i++) {
    await new Promise(resolve => setTimeout(resolve, 75))
  }
  assert.ok(ext.isActive, `Opening a .${first} file should activate Heme Law`)
  const us = first === 'uslaw' ? initial : await open('observatory.uslaw', 'uslaw')
  const station = await open('station.uslaw', 'uslaw')
  const jp = first === 'jplaw' ? initial : await open('chart.jplaw', 'jplaw')
  const lantern = await open('lantern.jplaw', 'jplaw')
  const supplements = await open('supplements.jplaw', 'jplaw')

  await definition(us, '§ 102a-2(a)(1)', us, '§ 102a–2')
  await definition(us, '98 U.S.C. § 101', station, '§ 101')
  await definition(jp, '第１２条の２第一項', jp, '第十二条の二')
  await definition(jp, '第二条', lantern, '第二条')
  await hover(us, '§ 102a-2(a)(1)', 'Moon maps')
  await hover(jp, '第１２条の２第一項', '星図の用意')
  await references(us, '§ 102a–2', station, '99 U.S.C. 102a-2')
  await references(jp, '第十二条の二', lantern, '第十二条の二')
  await outline(us, ['§ 101', '§ 102a–2'])
  await outline(jp, ['第一条', '第十二条の二'])
  await definition(station, '99 U. S. C. § 101', us, '§ 101')
  assert.equal((await ask('Definition', station, '§ 101 stays')).length, 0)
  await definition(supplements, '第十二条ノ二を', jp, '第十二条の二')
  await definition(supplements, '第１３条の２と', supplements, '第十三条ノ二')
  await hover(supplements, '第二条', '試験用の地図')
  await hover(supplements, '第１条', '二回目の観測')
  assert.equal((await ask('Definition', supplements, '第一条の番号')).length, 0)
  const groups = await ask('DocumentSymbol', supplements)
  assert.deepEqual(groups.map(s => s.name), ['第一条', '第十三条ノ二', '附　則', '附 則'])
  assert.deepEqual(groups[2].children.map(s => s.name), ['第一条', '第二条'])
  assert.deepEqual(groups[3].children.map(s => s.name), ['第一条'])
  await diagnostics(supplements)
  await append(supplements, '\n附則（令和九年法律第九十八号）第０１条を参照。\n附則（令和五年法律第一号）第００１条を参照。')
  await hover(supplements, '第０１条', '二回目の観測')
  assert.equal((await ask('Definition', supplements, '第００１条')).length, 0)
  await hover(supplements, '第００１条', '法令番号と条番号')
  await replace(supplements, '（令和九年法律第九十八号）　抄', '（令和五年法律第一号）　抄')
  assert.equal((await ask('Definition', supplements, '第０１条')).length, 0)
  await hover(supplements, '第００１条', '二回目の観測')
  await diagnostics(supplements)

  await replace(station, 'Title 98', 'Title 99')
  await diagnostics(station, 'ambiguous-heading')
  const conflict = await diagnostics(us, 'ambiguous-heading')
  assert.match(conflict.message, /1 section number /)
  assert.equal(conflict.relatedInformation[0].location.uri.toString(), station.uri.toString())
  await replace(station, 'Title 99', 'Title 98')
  await diagnostics(us)
  await diagnostics(station)
  await definition(us, '98 U.S.C. § 101', station, '§ 101')

  await append(jp, '第１２条の２　重複。\n')
  const warning = await diagnostics(jp, 'duplicate-heading')
  assert.equal(warning.severity, vscode.DiagnosticSeverity.Warning)
  assert.match(warning.message, /重複/)
  assert.equal(jp.getText(warning.range), '第１２条の２')
  assert.equal(warning.relatedInformation?.length, 1)
  assert.match(warning.relatedInformation[0].message, /条番号/)
  const earlier = warning.relatedInformation[0].location
  assert.equal(earlier.uri.toString(), jp.uri.toString())
  assert.equal(jp.getText(earlier.range), '第十二条の二')
  await replace(jp, '第１２条の２　重複。', '第十三条　追加。')
  await diagnostics(jp)
  await outline(jp, ['第一条', '第十二条の二', '第十三条'])
  await complete(us, '§ 10', '', '§ 102a–2')
  await complete(us, '§ 1', '01(a)(2).', '§ 102a–2', '(a)(2).')
  await complete(us, '§ 102a-', '. See the map.', '§ 102a–2', '. See the map.')
  await complete(us, '§ ', ' of title 98.', '§ 101', ' of title 98.')
  await complete(jp, '第１２条の', '', '第十二条の二')
  await complete(jp, '第１２', '条の２第一項に従う。', '第十二条の二', '第一項に従う。')

  await append(us, '\nSee 98 U.S.C. § 101 and § 101(b).\nSee 98 U.S.C.\n§ 101(c).')
  await definition(us, '§ 101(b)', station, '§ 101', '§ 101(b)'.length)
  await definition(us, '§ 101(c)', station, '§ 101')
  await replace(us, 'See 98 U.S.C.\n', 'See 42 C.F.R.\n')
  assert.equal((await ask('Definition', us, '§ 101(c)')).length, 0)
  await replace(us, 'See 42 C.F.R.\n', 'The rule is stated in\n')
  await definition(us, '§ 101(c)', us, '§ 101')
  await outline(us, ['§ 101', '§ 102a–2'])

  await append(jp, '\n星灯法第一条第一項若しくは第二項又は第２条を参照する。\n星灯法（案）第二条及び第１３条を参照する。')
  await definition(jp, '第２条', lantern, '第二条')
  assert.equal((await ask('Definition', jp, '第１３条')).length, 0)
  await replace(jp, '（星図の用意）', '第一条を参照。\n（星図の更新）')
  await hover(jp, '第１２条の２第一項', '星図の更新')
  await references(jp, '第十二条の二', lantern, '第十二条の二')
  assert.equal(vscode.workspace.isTrusted, false)
  console.log('Heme Law passed US and Japanese navigation, outline, completion and live diagnostics in Restricted Mode')
}
