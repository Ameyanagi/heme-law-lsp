const path = require('node:path')
const { LanguageClient, TransportKind } = require('vscode-languageclient/node')

let client

exports.activate = async function () {
  const command = path.join(__dirname, 'bin', 'heme-law-lsp')
  const documentSelector = ['uslaw', 'jplaw'].map(language => ({ language, scheme: 'file' }))
  client = new LanguageClient(
    'heme-law', 'Heme Law',
    { command, transport: TransportKind.stdio, options: { cwd: path.dirname(command) } },
    { documentSelector }
  )
  await client.start()
}

exports.deactivate = () => client?.stop()
