import { useVotes } from '../../hooks/useVotes.jsx'

const VOTE_OPTIONS = [
  { value: 'love', emoji: '❤️', label: 'Love' },
  { value: 'like', emoji: '👍', label: 'Like' },
  { value: 'pass', emoji: '👎', label: 'Pass' },
]

export default function VoteButtons({ listingId }) {
  const { myVote, bothVoted, voteResult, castVote, loading, voteCount } = useVotes(listingId)

  if (loading) {
    return <div className="h-12 bg-stone-100 rounded-lg animate-pulse" />
  }

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold text-stone-700">Your Vote</h3>

      <div className="flex gap-2">
        {VOTE_OPTIONS.map((opt) => {
          const isSelected = myVote === opt.value
          return (
            <button
              key={opt.value}
              onClick={() => castVote(opt.value)}
              className={`flex-1 flex flex-col items-center gap-1 py-3 px-2 rounded-xl border-2 transition-all text-sm font-medium
                ${isSelected
                  ? 'border-amber-400 bg-amber-50 text-amber-800'
                  : 'border-stone-200 bg-white text-stone-600 hover:border-stone-300 hover:bg-stone-50'
                }`}
            >
              <span className="text-xl">{opt.emoji}</span>
              <span className="text-xs">{opt.label}</span>
            </button>
          )
        })}
      </div>

      {/* Result area */}
      {bothVoted && voteResult ? (
        <div className="bg-stone-50 rounded-xl p-3 border border-stone-200 text-center">
          <div className="text-2xl mb-1">{voteResult.emoji}</div>
          <p className="text-sm font-semibold text-stone-800">{voteResult.label}</p>
          <p className="text-xs text-stone-500 mt-0.5">Combined verdict</p>
        </div>
      ) : myVote && !bothVoted ? (
        <p className="text-xs text-stone-400 text-center italic">
          You voted {myVote === 'love' ? '❤️ Love' : myVote === 'like' ? '👍 Like' : '👎 Pass'} — waiting for partner…
        </p>
      ) : null}
    </div>
  )
}
