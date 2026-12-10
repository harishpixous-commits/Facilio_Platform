/**
 * Platform rule defaults (demo values). Every one of these is configurable via
 * RuleDefault rows in the configuration layer (Settings UI); these are the
 * fallbacks and the values the seed writes at the GLOBAL level.
 */
export const RULE_DEFAULTS = {
  // Commercial
  depositMonths: 3,
  escalationPct: 5,
  discountApprovalThresholdPct: 10,
  dayCountBasis: 30, // days used to derive a daily rate from a monthly rate
  prorationBasis: "thirty_day" as "thirty_day" | "actual",
  gstDefaultPct: 18,

  // Security / lifecycle timers
  sessionDurationDays: 7,
  idleTimeoutMinutes: 30,
  holdTtlHours: 24,
  invitationExpiryDays: 7,
  emailVerificationExpiryHours: 48,
  passwordResetExpiryHours: 2,

  // Auth throttling
  loginMaxAttempts: 8,
  loginWindowMinutes: 15,
  loginLockoutMinutes: 15,
} as const;

export type RuleKey = keyof typeof RULE_DEFAULTS;

export type ResolvedRules = {
  [K in RuleKey]: (typeof RULE_DEFAULTS)[K];
};
