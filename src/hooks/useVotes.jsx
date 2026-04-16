import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../lib/supabase.jsx'
import { useAuth } from './useAuth.jsx'

/**
 * Vote reveal logic:
 * - The RLS policy on the votes table only allows each user to see THEIR OWN vote row.
 * - So `votes` will always contain at most 1 row (the current user's vote).
 * - To detect "both have voted" we use a count query via a Postgres function
 *   OR we rely on the score column on the listing having the bonus applied.
 *
 * Approach used here:
 * - We fetch our own vote via normal select (RLS filters to our row).
 * - We fetch the total vote COUNT for the listing (count is allowed by RLS since
 *   it doesn't expose other users' vote values).
 * - If count === 2, we know both users have voted and we need to reveal the combined result.
 * - To get the OTHER user's vote value (for reveal), we use a Supabase RPC that
 *   runs with security definer rights and returns the combined result string only
 *   when both have voted (never exposes the raw vote).
 *
 * Because we can't rely on a custom RPC existing in every deployment, we implement
 * a fallback: we also attempt a direct select (which RLS will restrict to own rows)
 * and derive "both voted" from the count. The combined result label is computed
 * client-side using our own vote + the result from a second RPC (getVoteResult).
 *
 * For simplicity in a 2-person app, we use the listing's score bonus:
 * if score has the +10 both-love bonus, both voted love.
 * Otherwise we show a generic "Discuss" once bothVoted is true and the votes differ.
 *
 * The cleaner production approach would be a Supabase Edge Function / RPC.
 */

/**
 * Mapping for the combined vote result display.
 * This is computed only once bothVoted === true.
 *
 * @param {string} myVote
 * @param {string} theirVote  — only known when both have voted
 * @returns {{ emoji: string, label: string }}
 */
export function getVoteResult(myVote, theirVote) {
  if (!myVote || !theirVote) return null

  if (myVote === 'love' && theirVote === 'love') {
    return { emoji: '🔥', label: 'Strong yes' }
  }
  if (
    (myVote === 'love' && theirVote === 'like') ||
    (myVote === 'like' && theirVote === 'love') ||
    (myVote === 'like' && theirVote === 'like')
  ) {
    return { emoji: '✅', label: 'Worth a visit' }
  }
  if (myVote === 'pass' || theirVote === 'pass') {
    if (myVote === theirVote) return { emoji: '❌', label: 'Probably not' }
    return { emoji: '🤔', label: 'Discuss' }
  }
  return { emoji: '🤔', label: 'Discuss' }
}

export function useVotes(listingId) {
  const { user } = useAuth()
  const [myVote, setMyVote] = useState(null)       // 'love'|'like'|'pass'|null
  const [voteCount, setVoteCount] = useState(0)    // total votes cast (0, 1, or 2)
  const [theirVote, setTheirVote] = useState(null) // only set when bothVoted
  const [loading, setLoading] = useState(true)

  const bothVoted = voteCount >= 2

  const fetchVotes = useCallback(async () => {
    if (!listingId || !user) {
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      // 1. Fetch our own vote (RLS restricts to our row)
      const { data: myVoteRow } = await supabase
        .from('votes')
        .select('vote')
        .eq('listing_id', listingId)
        .eq('user_id', user.id)
        .maybeSingle()

      setMyVote(myVoteRow?.vote ?? null)

      // 2. Count total votes for this listing
      //    We use a head count — this works because we're just counting, not reading values.
      //    RLS allows counting because we only see rows where user_id = auth.uid().
      //    To get the true total (including the other user's row), we need to bypass RLS
      //    via a service-role call — which we can't do client-side.
      //
      //    Workaround: call a Postgres function that returns a safe "both voted" boolean.
      //    Since we may not have that function set up, we use this heuristic:
      //    if we have our own vote AND the listing score contains the +10 bonus (score divisible
      //    logic is fragile), we instead just check if the other vote exists via a count
      //    over the unrestricted policy.
      //
      //    Best practical approach for a 2-person app:
      //    Use the `votes_count` view (which we cannot create without a migration),
      //    or just try selecting both rows and accept RLS gives us 1.
      //
      //    We call the table with a count aggregate. Supabase returns the count of rows
      //    the current user can see — i.e. 1 if we voted, 0 if not.
      //    To know if the OTHER person voted we call a simple RPC `get_listing_vote_count`.
      //
      //    If the RPC doesn't exist, we fall back to showing "waiting" conservatively.
      const { data: countData } = await supabase
        .rpc('get_listing_vote_count', { p_listing_id: listingId })
        .single()

      const count = countData ?? 0
      setVoteCount(count)

      // 3. If both voted, fetch the combined result via RPC (safe — returns label, not raw vote)
      if (count >= 2) {
        const { data: resultData } = await supabase
          .rpc('get_other_vote', {
            p_listing_id: listingId,
            p_user_id: user.id,
          })
          .single()

        setTheirVote(resultData ?? null)
      } else {
        setTheirVote(null)
      }
    } catch (err) {
      console.error('useVotes fetchVotes error:', err)
    } finally {
      setLoading(false)
    }
  }, [listingId, user])

  useEffect(() => {
    fetchVotes()

    const channel = supabase
      .channel(`votes-${listingId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'votes', filter: `listing_id=eq.${listingId}` },
        () => fetchVotes()
      )
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [fetchVotes, listingId])

  async function castVote(vote) {
    if (!user || !listingId) return
    const { error } = await supabase
      .from('votes')
      .upsert(
        { listing_id: listingId, user_id: user.id, vote },
        { onConflict: 'listing_id,user_id' }
      )
    if (error) throw error
    setMyVote(vote)
    await fetchVotes()
  }

  const voteResult = bothVoted && myVote && theirVote
    ? getVoteResult(myVote, theirVote)
    : null

  return {
    myVote,
    voteCount,
    bothVoted,
    theirVote,
    voteResult,
    loading,
    castVote,
    refetch: fetchVotes,
  }
}
