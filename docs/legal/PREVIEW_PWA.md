# Legal preview PWA

`legal-next.html` is a copy of the chamber page with the accessibility layer and preview manifest installed. It registers `legal-next-sw.js` only in a secure context. Serve the files together from the application static root. Localhost is suitable for local verification. `file:` cannot register a worker.

The worker caches only the listed static shell URLs. Requests for API data, authentication, and writes pass through to the network. Offline access shows the shell and any browser-local state already present. Staff must verify current records online. The copied page still contains the existing local workspace and its storage behavior.

Increment the cache version when changing shell assets. A waiting update offers a refresh button, which activates the worker and reloads the page after the controller changes. A first installation may activate without a waiting update. The worker scope covers the static root, but it only handles the exact shell URLs listed in the worker.

Browser installation, offline behavior, update behavior, and assistive technology still require a browser check on the intended host. The SVG is included in the manifest. Verify platform icon requirements before distribution.
