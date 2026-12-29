const assert = require('node:assert/strict')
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

async function definition(doc, fragment, target, expected) {
  const matches = await ask('Definition', doc, fragment)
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
  const symbols = await ask('DocumentSymbol', doc)
  assert.deepEqual(symbols.map(s => s.name), labels)
  assert.deepEqual(symbols.map(s => doc.getText(s.selectionRange)), labels)
}

async function diagnostics(doc, code) {
  for (let i = 0; i < 100; i++) {
    const items = vscode.languages.getDiagnostics(doc.uri).filter(d => d.source === 'lawls')
    if (items.length === 0 && !code) return
    if (items.length === 1 && items[0].code === code) return items[0]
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

exports.run = async function () {
  assert.equal(vscode.workspace.workspaceFolders?.[0].uri.fsPath, process.env.LAWLS_TEST_FILES)
  assert.equal(vscode.workspace.isTrusted, false, 'exercise the extension in Restricted Mode')
  const ext = vscode.extensions.getExtension('heme-local.heme-law')
  assert.ok(ext, 'the isolated profile must discover Heme Law')
  assert.equal(ext.extensionPath, process.env.LAWLS_TEST_EXTENSION)
  assert.equal(ext.packageJSON.capabilities?.untrustedWorkspaces?.supported, true)
  assert.deepEqual(ext.packageJSON.activationEvents, ['onLanguage:uslaw', 'onLanguage:jplaw'])
  await open('notes.txt', 'plaintext')
  assert.equal(ext.isActive, false)
  const first = process.env.LAWLS_FIRST_LANGUAGE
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

  await replace(station, 'Title 98', 'Title 99')
  await diagnostics(station, 'ambiguous-heading')
  await diagnostics(us, 'ambiguous-heading')
  await replace(station, 'Title 99', 'Title 98')
  await diagnostics(us)
  await diagnostics(station)
  await definition(us, '98 U.S.C. § 101', station, '§ 101')

  await append(jp, '第１２条の２　重複。\n')
  const warning = await diagnostics(jp, 'duplicate-heading')
  assert.equal(warning.severity, vscode.DiagnosticSeverity.Warning)
  assert.equal(jp.getText(warning.range), '第１２条の２')
  assert.equal(warning.relatedInformation?.length, 1)
  const earlier = warning.relatedInformation[0].location
  assert.equal(earlier.uri.toString(), jp.uri.toString())
  assert.equal(jp.getText(earlier.range), '第十二条の二')
  await replace(jp, '第１２条の２　重複。', '第十三条　追加。')
  await diagnostics(jp)
  await outline(jp, ['第一条', '第十二条の二', '第十三条'])
  await complete(us, '§ 10', '', '§ 102a–2')
  await complete(us, '§ 1', '01(a)(2).', '§ 102a–2', '(a)(2).')
  await complete(jp, '第１２条の', '', '第十二条の二')
  await complete(jp, '第１２', '条の２第一項に従う。', '第十二条の二', '第一項に従う。')
  assert.equal(vscode.workspace.isTrusted, false)
  console.log('Heme Law passed US and Japanese navigation, outline, completion and live diagnostics in Restricted Mode')
}
