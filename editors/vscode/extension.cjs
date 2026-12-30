const { readFile } = require('node:fs/promises')
const path = require('node:path')
const vscode = require('vscode')
const { DocumentSymbolRequest, LanguageClient, RevealOutputChannelOn, State, TransportKind } = require('vscode-languageclient/node')

const messages = vscode.env.language.startsWith('ja') ? require('./package.nls.ja.json') : require('./package.nls.json')
const examples = [
  { command: 'heme-law.openUSExample', language: 'uslaw', files: ['station.uslaw', 'observatory.uslaw'] },
  { command: 'heme-law.openJPExample', language: 'jplaw', files: ['lantern.jplaw', 'chart.jplaw'] }
]
const documentSelector = examples.flatMap(({ language }) => [
  { language, scheme: 'file' },
  { language, scheme: 'untitled' }
])

// Read only the fixed bundled files. Open the target first and keep its
// tab open when bringing the referring draft into focus.
async function openPair({ language, files }) {
  const texts = await Promise.all(files.map(name => readFile(path.join(__dirname, 'examples', name), 'utf8')))
  for (const content of texts) {
    const doc = await vscode.workspace.openTextDocument({ language, content })
    await vscode.window.showTextDocument(doc, { preview: false })
  }
}

function showState(status, state) {
  const starting = state === State.Starting
  const active = state === State.Running
  const { Information, Warning } = vscode.LanguageStatusSeverity
  status.busy = starting
  status.severity = starting || active ? Information : Warning
  status.text = messages[starting ? 'status.starting' : active ? 'status.active' : 'status.stopped']
  status.detail = messages[starting || active ? 'status.local' : 'status.unavailable']
}

// A language switch can keep the same document version. VS Code then
// reuses the previous outline unless the provider changes. Register
// each language separately on the same client, including on restart.
function separateOutlines(client) {
  client.registerFeature({
    getState: () => ({ kind: 'static' }),
    fillClientCapabilities() {},
    initialize(capabilities) {
      const symbols = client.getFeature(DocumentSymbolRequest.method)
      symbols.clear()
      for (const { language } of examples) {
        symbols.initialize(capabilities, documentSelector.filter(s => s.language === language))
      }
    },
    clear() {}
  })
}

// Keep startup errors in Output and the scoped language status, including
// errors for which the client normally forces a separate notification.
class DraftClient extends LanguageClient {
  error(message, data) {
    super.error(message, data, false)
  }
}

let client

exports.activate = async function (context) {
  for (const pair of examples) {
    context.subscriptions.push(vscode.commands.registerCommand(pair.command, () => openPair(pair)))
  }
  const status = vscode.languages.createLanguageStatusItem('heme-law', documentSelector)
  context.subscriptions.push(status)
  status.name = 'Heme Law'
  showState(status, State.Starting)

  const command = path.join(__dirname, 'bin', 'heme-law-lsp')
  client = new DraftClient(
    'heme-law', 'Heme Law',
    { command, transport: TransportKind.stdio, options: { cwd: path.dirname(command) } },
    { documentSelector, revealOutputChannelOn: RevealOutputChannelOn.Never, initializationFailedHandler: () => false }
  )
  separateOutlines(client)
  context.subscriptions.push(client.onDidChangeState(({ newState }) => showState(status, newState)))
  try {
    await client.start()
  } catch {
    showState(status, State.StartFailed)
  }
}

exports.deactivate = () => client?.needsStop() ? client.stop() : undefined
