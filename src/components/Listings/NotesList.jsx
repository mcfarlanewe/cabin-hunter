import { useState, useEffect, useRef } from 'react'
import { getNotes, saveNotes } from '../../lib/storage.jsx'
import { useAuth } from '../../hooks/useAuth.jsx'

function formatDate(ts) {
  if (!ts) return ''
  return new Date(ts).toLocaleDateString('en-AU', {
    day: 'numeric', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

export default function NotesList({ listingId }) {
  const { user } = useAuth()
  const [notes, setNotes] = useState([])
  const [content, setContent] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const bottomRef = useRef(null)

  function loadNotes() {
    const all = getNotes()
    setNotes(all.filter((n) => n.listing_id === listingId))
  }

  useEffect(() => {
    loadNotes()
    window.addEventListener('cabin_hunter_update', loadNotes)
    return () => window.removeEventListener('cabin_hunter_update', loadNotes)
  }, [listingId])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [notes])

  function handleSubmit(e) {
    e.preventDefault()
    if (!content.trim()) return
    setSubmitting(true)

    const newNote = {
      id: crypto.randomUUID(),
      listing_id: listingId,
      user_id: user.id,
      user_display_name: user.email,
      content: content.trim(),
      created_at: new Date().toISOString(),
    }

    const all = getNotes()
    saveNotes([...all, newNote])
    setContent('')
    setSubmitting(false)
  }

  return (
    <div className="space-y-4">
      <h3 className="text-sm font-semibold text-stone-700">Notes</h3>

      {notes.length === 0 ? (
        <p className="text-sm text-stone-400 italic">No notes yet. Be the first to add one.</p>
      ) : (
        <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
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

      <form onSubmit={handleSubmit} className="flex gap-2">
        <textarea
          className="flex-1 text-sm border border-stone-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-amber-400 resize-none min-h-[60px]"
          placeholder="Add a note…"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) handleSubmit(e) }}
        />
        <button
          type="submit"
          disabled={!content.trim() || submitting}
          className="self-end px-4 py-2 text-sm font-medium bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white rounded-lg transition-colors"
        >
          {submitting ? '…' : 'Add'}
        </button>
      </form>
    </div>
  )
}
