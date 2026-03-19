# Examples

The repository ships with two local demo pages:

- `examples/demo-pages/login.html`
- `examples/demo-pages/orders.html`

Use the CLI against these pages directly through `file://` resolution:

```bash
npm run build
node dist/cli.js inspect examples/demo-pages/login.html
node dist/cli.js list-commands examples/demo-pages/orders.html
node dist/cli.js run examples/demo-pages/login.html sign_in --arg email=demo@example.com --arg password=secret123
```
