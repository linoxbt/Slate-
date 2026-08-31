// Thin wrapper around Reown AppKit (WalletConnect) so the rest of the app
// only ever deals with a tiny, framework-agnostic store: getState() /
// subscribe() / connect() / disconnect().
//
// AppKit needs a project id from https://dashboard.reown.com. Without one we
// cannot open a real wallet connection, so we surface that clearly instead of
// faking a connection.

const PROJECT_ID = import.meta.env.VITE_REOWN_PROJECT_ID || "";

const listeners = new Set();
let state = {
  configured: Boolean(PROJECT_ID),
  ready: false,
  connecting: false,
  address: null,
  chainId: null,
  error: null,
};

let appKit = null;
let initPromise = null;

function emit() {
  for (const l of listeners) l(state);
}

function setState(patch) {
  state = { ...state, ...patch };
  emit();
}

async function ensureAppKit() {
  if (!PROJECT_ID) return null;
  if (appKit) return appKit;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      const [{ createAppKit }, { EthersAdapter }, { mainnet, arbitrum, base, optimism, polygon }] =
        await Promise.all([
          import("@reown/appkit"),
          import("@reown/appkit-adapter-ethers"),
          import("@reown/appkit/networks"),
        ]);

      appKit = createAppKit({
        adapters: [new EthersAdapter()],
        networks: [mainnet, arbitrum, base, optimism, polygon],
        projectId: PROJECT_ID,
        metadata: {
          name: "Nova",
          description: "Simple, fast, intelligent crypto swapping.",
          url: typeof window !== "undefined" ? window.location.origin : "https://nova.app",
          icons: [],
        },
        features: { analytics: false },
      });

      appKit.subscribeAccount((acc) => {
        setState({
          address: acc?.address || null,
          connecting: false,
        });
      });

      appKit.subscribeNetwork((net) => {
        setState({ chainId: net?.chainId ?? null });
      });

      setState({ ready: true });
      return appKit;
    } catch (err) {
      setState({ error: String(err?.message || err), connecting: false });
      return null;
    }
  })();

  return initPromise;
}

export const wallet = {
  getState() {
    return state;
  },
  subscribe(fn) {
    listeners.add(fn);
    fn(state);
    return () => listeners.delete(fn);
  },
  async connect() {
    if (!PROJECT_ID) {
      setState({ error: "Wallet connect is not configured." });
      return;
    }
    setState({ connecting: true, error: null });
    try {
      const kit = await ensureAppKit();
      if (!kit) return;
      await kit.open({ view: "Connect" });
    } catch (err) {
      setState({ connecting: false, error: String(err?.message || err) });
    }
  },
  async disconnect() {
    try {
      const kit = await ensureAppKit();
      if (kit) await kit.disconnect();
    } catch {
      // Nothing useful to do if the wallet is already gone.
    }
    setState({ address: null });
  },
};

export function shortAddress(addr) {
  if (!addr) return "";
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}