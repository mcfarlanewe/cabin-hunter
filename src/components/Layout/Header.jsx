import { useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth.jsx'
import { useComparison } from '../../App.jsx'

const navLinks = [
  { to: '/',        label: 'Tracker' },
  { to: '/search',  label: 'Search' },
  { to: '/map',     label: 'Map' },
  { to: '/compare', label: 'Compare' },
]

export default function Header() {
  const { user, signOut } = useAuth()
  const { compareIds } = useComparison()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)

  async function handleSignOut() {
    await signOut()
    navigate('/login')
  }

  const navLinkClass = ({ isActive }) =>
    `text-sm font-medium px-3 py-1.5 rounded-lg transition-colors ${
      isActive
        ? 'bg-amber-100 text-amber-800'
        : 'text-stone-600 hover:text-stone-900 hover:bg-stone-100'
    }`

  return (
    <header className="bg-white border-b border-stone-200 sticky top-0 z-40">
      <div className="container mx-auto px-4 max-w-7xl">
        <div className="flex items-center justify-between h-14">
          {/* Logo */}
          <NavLink to="/" className="flex items-center gap-2 font-bold text-stone-800 text-lg">
            <span>🏕️</span>
            <span>Cabin Hunter</span>
          </NavLink>

          {/* Desktop nav */}
          <nav className="hidden md:flex items-center gap-1">
            {navLinks.map((link) => (
              <NavLink key={link.to} to={link.to} end={link.to === '/'} className={navLinkClass}>
                {link.label}
                {link.to === '/compare' && compareIds.length > 0 && (
                  <span className="ml-1 bg-amber-500 text-white text-xs rounded-full w-4 h-4 inline-flex items-center justify-center font-bold">
                    {compareIds.length}
                  </span>
                )}
              </NavLink>
            ))}
          </nav>

          {/* User + logout */}
          <div className="hidden md:flex items-center gap-3">
            <span className="text-xs text-stone-400 truncate max-w-[160px]">{user?.email}</span>
            <button
              onClick={handleSignOut}
              className="text-xs text-stone-500 hover:text-stone-800 px-3 py-1.5 rounded-lg border border-stone-200 hover:border-stone-300 transition-colors"
            >
              Sign out
            </button>
          </div>

          {/* Mobile hamburger */}
          <button
            className="md:hidden p-2 rounded-lg text-stone-600 hover:bg-stone-100"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label="Toggle menu"
          >
            {menuOpen ? (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            ) : (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            )}
          </button>
        </div>

        {/* Mobile menu */}
        {menuOpen && (
          <div className="md:hidden py-3 border-t border-stone-100 space-y-1">
            {navLinks.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.to === '/'}
                className={navLinkClass}
                onClick={() => setMenuOpen(false)}
              >
                {link.label}
                {link.to === '/compare' && compareIds.length > 0 && (
                  <span className="ml-1 bg-amber-500 text-white text-xs rounded-full w-4 h-4 inline-flex items-center justify-center font-bold">
                    {compareIds.length}
                  </span>
                )}
              </NavLink>
            ))}
            <div className="pt-2 border-t border-stone-100 flex items-center justify-between">
              <span className="text-xs text-stone-400 truncate">{user?.email}</span>
              <button
                onClick={handleSignOut}
                className="text-xs text-stone-500 hover:text-stone-800 px-3 py-1.5 rounded-lg border border-stone-200"
              >
                Sign out
              </button>
            </div>
          </div>
        )}
      </div>
    </header>
  )
}
