import { useState, useEffect, useCallback } from 'react'
import { getVotes, saveVotes } from '../lib/storage.jsx'
import { useAuth } from './useAuth.jsx'

/**
 * Vote reveal mechanic (localStorage edition):
 *
 * - Each persona's vote is stored under their ID in storage.
 * - You can always see YOUR OWN vote.
 * - The other persona's vote is only revealed once BOTH have voted.
 * - Combined result labels are computed client-side from both votes.
 */

export function getVoteResult(myVote, theirVote) {
  if (!myVote || !theirVote) return null
  if (myVote === 'love' && theirVote === 'love')
    return { emoji: '🔥', label: 'Strong yes' }
  if (
    (myVote === 'love'  && theirVote === 'like') ||
    (myVote === 'like'  && theirVote === 'love') ||
    (myVote === 'like'  && theirVote === 'like')
  ) return { emoji: '✅', label: 'Worth a visit' }
  if (myVote === 'pass' && theirVote === 'pass')
    return { emoji: '❌', label: 'Probably not' }
  return { emoji: '🤔', label: 'Discuss' }
}

export function useVotes(listingId) {
  const { user } = useAuth()
  const [myVote, setMyVote]       = useState(null)
  const [theirVote, setTheirVote] = useState(null)
  const [voteCount, setVoteCount] = useState(0)
  const [loading, setLoading]     = useState(true)

  const loadVotes = useCallback(() => {
    if (!listingId || !user) { setLoading(false); return }

    const all = getVotes()
    const forListing = all[listingId] || {}

    const mine = forListing[user.id] || null
    setMyVote(mine)

    const count = Object.values(forListing).filter(Boolean).length
    setVoteCount(count)

    // Only expose the other person's vote once both have voted
    if (count >= 2) {
      const otherEntry = Object.entries(forListing).find(([pid]) => pid !== user.id)
      setTheirVote(otherEntry ? otherEntry[1] : null)
    } else {
      setTheirVote(null)
    }

    setLoading(false)
  }, [listingId, user?.id])

  useEffect(() => {
    loadVotes()
    window.addEventListener('cabin_hunter_update', loadVotes)
    return () => window.removeEventListener('cabin_hunter_update', loadVotes)
  }, [loadVotes])

  function castVote(vote) {
    if (!user || !listingId) return
    const all = getVotes()
    const forListing = all[listingId] || {}
    saveVotes({ ...all, [listingId]: { ...forListing, [user.id]: vote } })
    setMyVote(vote)
  }

  const bothVoted  = voteCount >= 2
  const voteResult = bothVoted && myVote && theirVote
    ? getVoteResult(myVote, theirVote)
    : null

  return { myVote, voteCount, bothVoted, theirVote, voteResult, loading, castVote, refetch: loadVotes }
}
