// Canonical JSON is defined once, in the settlement engine (PRD Appendix E, rule 11). This name
// is kept for the code that hashes frozen terms, so there is one implementation, not two.
export { canonical as canonicalJson } from "@/server/domain/settlement/canonical";
