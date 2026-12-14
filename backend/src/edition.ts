/* Standalone edition policy helpers. No API route or permission guard is wired here.
 * Typing note: the unit tests execute this file as plain JavaScript (vm), so
 * types are expressed through inference-friendly defaults instead of TS-only
 * annotation syntax. Signatures still check strictly under tsc. */
const MISSING_EDITION = '\u0000__missing_edition__';

export const EDITIONS = Object.freeze(['chamber', 'trading', 'both']);

/* Known Trading Member baseline mirrors migration 031. Chamber billing is
 * intentionally separated: legal:fees is never part of the default bundle. */
const TRADING_MEMBER = Object.freeze([
  'dashboard:read',
  'organizations:read', 'organizations:write',
  'contacts:read', 'contacts:write',
  'leads:read', 'leads:write',
  'deals:read', 'deals:write',
  'quotations:read', 'quotations:write',
  'invoices:read', 'products:read', 'suppliers:read',
  'tasks:read', 'tasks:write', 'warehouses:read',
]);

const CHAMBER_MEMBER = Object.freeze(['dashboard:read', 'legal:read', 'legal:write']);
const CHAMBER_FEE_PRIVILEGE = Object.freeze(['legal:fees']);

export const PERMISSION_BUNDLES = Object.freeze({
  chamber: Object.freeze({ member: CHAMBER_MEMBER, optionalPrivileged: CHAMBER_FEE_PRIVILEGE }),
  trading: Object.freeze({ member: TRADING_MEMBER, optionalPrivileged: Object.freeze([]) }),
  both: Object.freeze({
    member: Object.freeze([...new Set([...TRADING_MEMBER, ...CHAMBER_MEMBER])]),
    optionalPrivileged: CHAMBER_FEE_PRIVILEGE,
  }),
});

export const MODULES = Object.freeze([
  { key: 'dashboard', label: 'Dashboard', editions: EDITIONS, permissions: { chamber: ['dashboard:read'], trading: ['dashboard:read'], both: ['dashboard:read'] } },
  { key: 'clients', label: 'Clients', editions: EDITIONS, permissions: { chamber: ['legal:read'], trading: ['organizations:read'], both: ['legal:read', 'organizations:read'] } },
  { key: 'cases', label: 'Cases', editions: ['chamber', 'both'], permissions: { chamber: ['legal:read'], both: ['legal:read'] } },
  { key: 'matters', label: 'Matters', editions: ['chamber', 'both'], permissions: { chamber: ['legal:read'], both: ['legal:read'] } },
  { key: 'diary', label: 'Court diary', editions: ['chamber', 'both'], permissions: { chamber: ['legal:read'], both: ['legal:read'] } },
  { key: 'cause-list', label: 'Court lists', editions: ['chamber', 'both'], permissions: { chamber: ['legal:read'], both: ['legal:read'] } },
  { key: 'chamber-operations', label: 'Chamber operations', editions: ['chamber', 'both'], permissions: { chamber: ['legal:read'], both: ['legal:read'] } },
  { key: 'legal-billing', label: 'Legal billing', editions: ['chamber', 'both'], permissions: { chamber: ['legal:fees'], both: ['legal:fees'] } },
  { key: 'leads', label: 'Leads', editions: ['trading', 'both'], permissions: { trading: ['leads:read'], both: ['leads:read'] } },
  { key: 'deals', label: 'Deals', editions: ['trading', 'both'], permissions: { trading: ['deals:read'], both: ['deals:read'] } },
  { key: 'quotations', label: 'Quotations', editions: ['trading', 'both'], permissions: { trading: ['quotations:read'], both: ['quotations:read'] } },
  { key: 'invoices', label: 'Invoices', editions: ['trading', 'both'], permissions: { trading: ['invoices:read'], both: ['invoices:read'] } },
  { key: 'catalog', label: 'Products', editions: ['trading', 'both'], permissions: { trading: ['products:read'], both: ['products:read'] } },
  { key: 'suppliers', label: 'Suppliers', editions: ['trading', 'both'], permissions: { trading: ['suppliers:read'], both: ['suppliers:read'] } },
  { key: 'warehouses', label: 'Warehouses', editions: ['trading', 'both'], permissions: { trading: ['warehouses:read'], both: ['warehouses:read'] } },
]);

export function normalizeEdition(value = MISSING_EDITION) {
  if (typeof value !== 'string' || value === MISSING_EDITION) throw new Error('Workspace edition must be a string');
  const edition = value.trim().toLowerCase();
  if (!EDITIONS.includes(edition)) throw new Error('Workspace edition must be chamber, trading, or both');
  return edition;
}

export function moduleVisibilityMatrix() {
  return MODULES.map(module => ({
    key: module.key,
    label: module.label,
    visibleIn: [...module.editions],
    permissionsByEdition: Object.fromEntries(Object.entries(module.permissions).map(([edition, permissions]) => [edition, [...permissions]])),
  }));
}

export function permissionBundle(edition = MISSING_EDITION) {
  const key = normalizeEdition(edition);
  const bundle = key === 'chamber' ? PERMISSION_BUNDLES.chamber
    : key === 'trading' ? PERMISSION_BUNDLES.trading : PERMISSION_BUNDLES.both;
  return { edition: key, member: [...bundle.member], optionalPrivileged: [...bundle.optionalPrivileged] };
}

/* Navigation visibility is a convenience only. Every API route must continue
 * to enforce the authenticated role's permission independently. */
export function generateNavConfig(edition = MISSING_EDITION, permissions = ['']) {
  const key = normalizeEdition(edition);
  const granted = new Set(Array.isArray(permissions) ? permissions : []);
  return MODULES
    .filter(module => module.editions.includes(key))
    .filter(module => {
      const required = (key === 'chamber' ? module.permissions.chamber
        : key === 'trading' ? module.permissions.trading : module.permissions.both) || [];
      return required.length > 0 && required.some(permission => granted.has(permission));
    })
    .map(module => ({ key: module.key, label: module.label }));
}
