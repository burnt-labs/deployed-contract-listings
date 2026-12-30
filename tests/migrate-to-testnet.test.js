// Runs a copy of scripts/migrate-to-testnet.ts against a local stand-in for the
// mainnet API and the testnet node. The real script uploads contracts, so the
// copy's URLs all point at 127.0.0.1 and it only sees a fixture contracts.json.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { execFile } = require('node:child_process');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const http = require('node:http');
const { createRequire } = require('node:module');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const SCRIPT = path.join(ROOT, 'scripts/migrate-to-testnet.ts');
const REMOTE_URLS = [
  'https://api.xion-mainnet-1.burnt.com',
  'https://rpc.xion-mainnet-1.burnt.com:443',
  'https://rpc.xion-testnet-2.burnt.com:443',
];
// Public test mnemonic; it holds nothing.
const MNEMONIC = 'abandon '.repeat(11) + 'about';

// cosmjs-types is a dependency of @cosmjs/stargate, not of this repo.
const requireFromStargate = createRequire(require.resolve('@cosmjs/stargate'));
const { BaseAccount } = requireFromStargate('cosmjs-types/cosmos/auth/v1beta1/auth');
const { QueryAccountResponse } = requireFromStargate('cosmjs-types/cosmos/auth/v1beta1/query');
const { SimulateResponse } = requireFromStargate('cosmjs-types/cosmos/tx/v1beta1/service');

const CODE_ID = '2332';

const CONTRACT = {
  name: 'Fixture Contract',
  description: 'Only used by the test',
  mainnet: { code_id: '1', hash: 'ABCD', governance: 'Genesis' },
  release: { url: 'https://example.com', version: 'v1.0.0' },
  author: { name: 'Test', url: 'https://example.com' },
  deprecated: false,
};

// Trimmed from what a testnet node (CometBFT 0.39.0) answers.
const STATUS = {
  node_info: {
    protocol_version: { p2p: '8', block: '11', app: '0' },
    id: '2c77cfeba48aa3eb780f2a9f98585efcba57eed5',
    listen_addr: '127.0.0.1:26656',
    network: 'xion-testnet-2',
    version: '0.39.0',
    channels: '40202122233038606100',
    moniker: 'local',
    other: { tx_index: 'on', rpc_address: 'tcp://127.0.0.1:26657' },
  },
  sync_info: {
    latest_block_hash: '94CB18155D6B36D846BE53EE883F78B2C6899BFF2A5B26CEEFC088FCB21E662B',
    latest_app_hash: 'A518386248F90CADDAD061164391B07D0A572904EC7566EF23979129956E4926',
    latest_block_height: '22519063',
    latest_block_time: '2026-12-30T05:35:42.127440144Z',
    earliest_block_hash: '',
    earliest_app_hash: '',
    earliest_block_height: '0',
    earliest_block_time: '1970-01-01T00:00:00Z',
    catching_up: false,
  },
  validator_info: {
    address: '46B49D8C5423649D41AEF4877723BC826A5F71A8',
    pub_key: {
      type: 'tendermint/PubKeyEd25519',
      value: '6lniggcthC3jlpvvoWyJUadl4Y+Bj5NDThDyXYS66BE=',
    },
    voting_power: '0',
  },
};

// Result of a real testnet upload, reduced to its first event and the one that
// carries the code ID.
const STORE_RESULT = {
  code: 0,
  data: 'Ek8KJi9jb3Ntd2FzbS53YXNtLnYxLk1zZ1N0b3JlQ29kZVJlc3BvbnNlEiUInBISIObj4Q8hSWhnY6OyZDpN70TcFzG7h0aSKUPwV7tuIB30',
  log: '',
  info: '',
  gas_wanted: '2669618',
  gas_used: '1930574',
  events: [
    {
      type: 'coin_spent',
      attributes: [
        { key: 'spender', value: 'xion10fzugxhgzzpgchwlll7ygh2ks8p7e8whalp3sc', index: true },
        { key: 'amount', value: '66741uxion', index: true },
      ],
    },
    {
      type: 'store_code',
      attributes: [
        {
          key: 'code_checksum',
          value: 'e6e3e10f2149686763a3b2643a4def44dc1731bb8746922943f057bb6e201df4',
          index: true,
        },
        { key: 'code_id', value: CODE_ID, index: true },
        { key: 'msg_index', value: '0', index: true },
      ],
    },
  ],
  codespace: '',
};

/** Local node and API. Anything the script is not known to call lands in `unexpected`. */
async function startNode(accountNumber) {
  const broadcasts = [];
  const unexpected = [];

  const queries = {
    '/cosmos.auth.v1beta1.Query/Account': () =>
      QueryAccountResponse.encode({
        account: {
          typeUrl: '/cosmos.auth.v1beta1.BaseAccount',
          value: BaseAccount.encode(
            BaseAccount.fromPartial({ accountNumber: BigInt(accountNumber), sequence: 0n })
          ).finish(),
        },
      }).finish(),
    '/cosmos.tx.v1beta1.Service/Simulate': () =>
      SimulateResponse.encode(
        SimulateResponse.fromPartial({ gasInfo: { gasUsed: 1000000n, gasWanted: 0n } })
      ).finish(),
  };

  const methods = {
    status: () => STATUS,
    abci_query: (params) => {
      const query = queries[params.path];
      if (!query) return undefined;
      return {
        response: {
          code: 0,
          log: '',
          info: '',
          index: '0',
          key: null,
          value: Buffer.from(query()).toString('base64'),
          proofOps: null,
          height: '1',
          codespace: '',
        },
      };
    },
    broadcast_tx_sync: (params) => {
      const hash = createHash('sha256')
        .update(Buffer.from(params.tx, 'base64'))
        .digest('hex')
        .toUpperCase();
      broadcasts.push({ hash, tx: params.tx });
      return { code: 0, data: '', log: '', codespace: '', hash };
    },
    tx_search: (params) => {
      const found = broadcasts.filter(({ hash }) => params.query === `tx.hash='${hash}'`);
      return {
        txs: found.map(({ hash, tx }) => ({
          hash,
          height: '20934607',
          index: 0,
          tx_result: STORE_RESULT,
          tx,
        })),
        total_count: String(found.length),
      };
    },
  };

  function answer(req, body) {
    if (req.method === 'GET' && req.url === `/cosmwasm/wasm/v1/code/${CONTRACT.mainnet.code_id}`) {
      return { data: Buffer.from('\0asm\x01\0\0\0', 'latin1').toString('base64') };
    }
    if (req.method !== 'POST') return undefined;
    const { id, method, params } = JSON.parse(body);
    const result = methods[method]?.(params ?? {});
    return result && { jsonrpc: '2.0', id, result };
  }

  const server = http.createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    let reply;
    let failure = '';
    try {
      reply = answer(req, body);
    } catch (error) {
      failure = ` (${error.message})`;
    }
    if (!reply) {
      unexpected.push(`${req.method} ${req.url} ${body.slice(0, 200)}${failure}`);
      res.statusCode = 500;
    }
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify(reply ?? { error: 'unexpected request' }));
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

  return {
    url: `http://127.0.0.1:${server.address().port}`,
    broadcasts,
    unexpected,
    close() {
      server.closeAllConnections();
      server.close();
    },
  };
}

/** The script with every remote URL replaced. Throws rather than return a copy that could reach a chain. */
function localScript(url) {
  let source = fs.readFileSync(SCRIPT, 'utf8');
  for (const remote of REMOTE_URLS) {
    assert.equal(source.split(remote).length, 2, `expected ${remote} once in the script`);
    source = source.replace(remote, url);
  }
  assert.ok(!source.includes('burnt.com'), 'the copy must not contain a real chain URL');
  return source;
}

function run(file, cwd) {
  // Only what the script needs: a proxy or .env setting must not leak in.
  const env = { PATH: process.env.PATH, HOME: cwd, MNEMONIC };
  return new Promise((resolve) => {
    execFile(
      process.execPath,
      [require.resolve('tsx/cli'), file],
      { cwd, env, timeout: 60_000 },
      (error, stdout, stderr) => resolve({ error, output: stdout + stderr })
    );
  });
}

for (const accountNumber of ['101241', '9223372036978232597']) {
  test(`uploads once and saves the code ID for account number ${accountNumber}`, async (t) => {
    const node = await startNode(accountNumber);
    t.after(() => node.close());

    // Inside the checkout, so the copy resolves the repo's node_modules.
    const dir = fs.mkdtempSync(path.join(ROOT, '.migrate-test-'));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    const script = path.join(dir, 'scripts/migrate-to-testnet.ts');
    const contracts = path.join(dir, 'contracts.json');
    fs.mkdirSync(path.dirname(script));
    fs.writeFileSync(script, localScript(node.url));
    fs.writeFileSync(contracts, JSON.stringify([CONTRACT]));

    const { error, output } = await run(script, dir);

    assert.equal(error, null, output);
    assert.deepEqual(node.unexpected, [], output);
    assert.equal(node.broadcasts.length, 1, `expected one broadcast\n${output}`);
    const [saved] = JSON.parse(fs.readFileSync(contracts, 'utf8'));
    assert.ok(saved.testnet, `nothing was saved after the upload\n${output}`);
    assert.equal(saved.testnet.code_id, CODE_ID);
    assert.equal(saved.testnet.hash, node.broadcasts[0].hash);
  });
}
