/**
 * Rewrites backend-returned internal `/api/v*` route references into plain,
 * user-friendly UI guidance so raw API endpoints never appear in user-facing
 * alerts, banners, or notifications.
 */
interface EndpointRewriteRule {
  pattern: RegExp;
  replacement: string;
}

const KNOWN_ENDPOINT_REWRITES: readonly EndpointRewriteRule[] = [
  {
    pattern:
      /(?:\bat\s+)?(?:GET\s+)?\/api\/v\d+\/me\/portfolio\/opening-suggestions/gi,
    replacement: 'the suggested openings in Movements & Transfers',
  },
  {
    pattern:
      /(?:\bat\s+)?(?:(?:GET|POST|PUT|PATCH|DELETE)\s+)?\/api\/v\d+\/me\/portfolio\/pending-trades(?:\/[^\s,;.()'"`]+)?/gi,
    replacement: 'in the Pending Trades tab',
  },
  {
    pattern:
      /(?:\bat\s+)?(?:(?:GET|POST|PUT|PATCH|DELETE)\s+)?\/api\/v\d+\/me\/portfolio\/broker-import-starts/gi,
    replacement: 'in Import Start Date settings',
  },
  {
    pattern:
      /(?:\bat\s+)?(?:(?:GET|POST|PUT|PATCH|DELETE)\s+)?\/api\/v\d+\/admin\/portfolio\/instrument-(?:aliases(?:\/[^\s,;.()'"`]+)?|fund-shares|bond-facts|maturities|business-trusts(?:\/[^\s,;.()'"`]+)?|valuations(?:\/seed)?)/gi,
    replacement: 'in Admin Portal → Holdings & Instruments',
  },
  {
    pattern:
      /(?:\bat\s+|(?:one\s+of\s+))?(?:(?:GET|POST|PUT|PATCH|DELETE)\s+)?\/api\/v\d+\/me\/portfolio\/account-holders(?:\s+lists\s+them)?/gi,
    replacement: 'in Settings → Account Holders',
  },
  {
    pattern:
      /(?:\b(?:through|at)\s+)?(?:(?:GET|POST|PUT|PATCH|DELETE)\s+)?\/api\/v\d+\/me\/corporate-actions\/perform/gi,
    replacement: 'in the Corporate Actions tab',
  },
  {
    pattern:
      /(?:\bat\s+)?(?:(?:GET|POST|PUT|PATCH|DELETE)\s+)?\/api\/v\d+\/me\/portfolio\/properties\/sales/gi,
    replacement: 'in the Property Sales panel',
  },
  {
    pattern:
      /(?:\b(?:with|at|by)\s+)?(?:(?:GET|POST|PUT|PATCH|DELETE)\s+)?\/api\/v\d+\/admin\/charges\/[^\s,;.()'"`]+/gi,
    replacement: 'in Admin Portal → Charges Admin',
  },
  {
    pattern:
      /(?:\b(?:with|at)\s+)?(?:(?:GET|POST|PUT|PATCH|DELETE)\s+)?\/api\/v\d+\/admin\/tax\/gazette-cursor/gi,
    replacement: 'in Admin Portal → Gazette Watch',
  },
  {
    pattern:
      /\s*\(\s*or\s+(?:GET\s+)?\/api\/v\d+\/public\/privacy\/rights\s*\)/gi,
    replacement: '',
  },
  {
    pattern:
      /(?:\bat\s+)?(?:(?:GET|POST|PUT|PATCH|DELETE)\s+)?\/api\/v\d+\/public\/privacy\/rights/gi,
    replacement: 'on the Privacy Notice page',
  },
  {
    pattern:
      /(?:\bat\s+)?(?:(?:GET|POST|PUT|PATCH|DELETE)\s+)?\/api\/v\d+\/me\/tax\/profiles\/[^\s,;.()'"`]+/gi,
    replacement: 'in Tax Filing → Family Members',
  },
];

const GENERIC_API_PATH_PATTERN =
  /(?:\b(?:at|via|with|through|to|from)\s+)?(?:(?:GET|POST|PUT|PATCH|DELETE)\s+)?\/api\/v\d+\/[^\s,;.()'"`]+/gi;

export function sanitizeApiEndpoints(text: string): string {
  if (!text || !text.includes('/api/v')) {
    return text;
  }

  let sanitized = text;
  for (const rule of KNOWN_ENDPOINT_REWRITES) {
    sanitized = sanitized.replace(rule.pattern, rule.replacement);
  }

  sanitized = sanitized.replace(GENERIC_API_PATH_PATTERN, '');

  return sanitized
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .trim();
}
