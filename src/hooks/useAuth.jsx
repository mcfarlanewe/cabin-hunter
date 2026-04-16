import { useState, useContext, createContext } from 'react'

/**
 * Persona-based identity — no passwords, no server, no login screen.
 *
 * There are two fixed personas. The active persona is remembered in localStorage
 * per browser so each person naturally stays as themselves on their own device.
 *
 * To change the display names, edit the PERSONAS array below.
 */
export const PERSONAS = [
  { id: 'person1', name: 'Will' },
  { id: 'person2', name: 'Partner' },
]

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [personaId, setPersonaId] = useState(
    () => localStorage.getItem('cabin_hunter_persona') || 'person1'
  )

  const persona = PERSONAS.find((p) => p.id === personaId) || PERSONAS[0]

  // `user` is shaped like the old Supabase user object so component code needs no changes.
  const user = { id: personaId, email: persona.name }

  function switchPersona(id) {
    setPersonaId(id)
    localStorage.setItem('cabin_hunter_persona', id)
  }

  return (
    <AuthContext.Provider value={{ user, persona, personas: PERSONAS, switchPersona }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider')
  return ctx
}
