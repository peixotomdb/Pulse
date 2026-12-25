# Security

Pulse reads system metrics locally and makes no network requests. The Tauri allowlist is restricted to the two window calls the popover needs (`setSize`, `hide`), and the webview runs under a strict CSP.

If you find a vulnerability, please report it privately through [GitHub security advisories](https://github.com/peixotomdb/Pulse/security/advisories/new) rather than a public issue. You will get a reply within a week.
