-- TripSplit Additive Migration: Explicit Schema/Table/RPC Grants for Authenticated Role
-- RLS remains enabled and enforces all row-level authorization rules.

GRANT USAGE ON SCHEMA public TO anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;

GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated;
