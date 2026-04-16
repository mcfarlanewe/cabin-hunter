import { useState, useEffect, useRef } from 'react'
import { supabase } from '../../lib/supabase.jsx'
import { useAuth } from '../../hooks/useAuth.jsx'

function formatDate(ts) {
  if (!ts) return ''
  const d = new Date(ts)
  return d.toLocaleDateString('en-AU', {
    day: 'numeric', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

export default function NotesList({ listingId }) {
  const { user } = useAuth()
  const [notes, setNotes] = useState([])
  const [loading, setLoading] = useState(true)
  const [content, setContent] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const bottomRef = useRef(null)

  async function fetchNotes() {
    const { data, error } = await supabase
      .from('notes')
      .select('*')
      .eq('listing_id', listingId)
      .order('created_at', { ascending: true })

    if (!error) setNotes(data || [])
    setLoading(false)
  }

  useEffect(() => {
    fetchNotes()

    const channel = supabase
      .channel(`notes-${listingId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'notes', filter: `listing_id=eq.${listingId}` },
        () => fetchNotes()
      )
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [listingId])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [notes])

  async function handleSubmit(e) {
    e.preventDefault()
    if (!content.trim() || !user) return
    setSubmitting(true)
    try {
      const displayName = user.email?.split('@')[0] || 'User'
      const { error } = await supabase.from('notes').insert({
        listing_id: listingId,
        user_id: user.id,
        user_display_name: displayName,
        content: content.trim(),
      })
      if (error) throw error
      setContent('')
    } catch (err) {
      alert('Failed to add note: ' + err.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-4">
      <h3 className="text-sm font-semibold text-stone-700">Notes</h3>

      {loading ? (
        <div className="space-y-2">
          {[1, 2].map((i) => (
            <div key={i} className="h-16 bg-stone-100 rounded-lg animate-pulse" />
          ))}
        </div>
      ) : notes.length === 0 ? (
        <p className="text-sm text-stone-400 italic">No notes yet. Be the first to add one.</p>
      ) : (
        <div className="space-y-3 max-h-64 overflow-y-auto scrollbar-thin pr-1">
          {notes.map((note) => (
            <div key={note.id} className="bg-stone-50 rounded-lg p-3 border border-stone-100">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-semibold text-stone-600">{note.user_display_name}</span>
                <span className="text-xs text-stone-400">{formatDate(note.created_at)}</span>
              </div>
              <p className="text-sm text-stone-700 whitespace-pre-wrap">{note.content}</p>
            </div>
          ))}
          <div ref={bottomRef} />
        </div>
      )}

      {/* Add note */}
      <form onSubmit={handleSubmit} className="flex gap-2">
        <textarea
          className="flex-1 text-sm border border-stone-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-amber-400 resize-none min-h-[60px]"
          placeholder="Add a note..."
          value={content}
          onChange={(e) => setContent(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) handleSubmit(e)
          }}
        />
        <button
          type="submit"
          disabled={!content.trim() || submitting}
          className="self-end px-4 py-2 text-sm font-medium bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white rounded-lg transition-colors"
        >
          {submitting ? '...' : 'Add'}
        </button>
      </form>
    </div>
  )
}
