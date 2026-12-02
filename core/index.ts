/**
 * core: shared, dependency-free concord logic.
 * Everything is generated from rules/concords.json (DRAFT rules, unverified).
 */
export {
  classify,
  subjectConcord,
  objectConcord,
  ruleSource,
  checkAgreement,
  labelFor,
  type ClassId,
  type ConcordId,
  type CheckStatus,
  type AgreementResult,
} from "./concord.ts";
export { classes, personConcords, knownGaps, meta } from "./generated/tables.ts";
