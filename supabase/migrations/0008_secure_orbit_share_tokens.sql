-- ============================================================================
-- InternStellar — security fix: orbit_share_tokens token enumeration
--
-- Drops the "orbit_share_tokens_public_read" RLS policy. It allowed any
-- caller — including anon, which holds the default SELECT grant on the
-- table — to read every enabled row via PostgREST, i.e. enumerate all
-- share tokens, defeating the secrecy of the token capability.
--
-- The public sharing path is unaffected: get_public_orbit(p_token uuid) is
-- SECURITY DEFINER, so it reads orbit_share_tokens as the table owner and
-- never relied on this policy. Owners still manage their own row through
-- "orbit_share_tokens_own_all".
--
-- Applied to the live project (db.ygrhcgkkjxvsmwfercaf) on 2026-06-10.
-- Idempotent: `drop policy if exists`.
-- ============================================================================

drop policy if exists "orbit_share_tokens_public_read" on public.orbit_share_tokens;
