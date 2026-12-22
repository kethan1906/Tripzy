import { Link } from 'react-router-dom'
import useAuthStore from '../../store/authStore'

export default function PublicHeader({ tagline }) {
  const token = useAuthStore((s) => s.token)
  return (
    <header className="masthead">
      <div className="shell flex flex-wrap items-end justify-between gap-4 py-5">
        <div>
          <Link to="/" className="wordmark">Tripzy</Link>
          {tagline && <p className="mt-1 max-w-[60ch] text-[#e9e2cf]">{tagline}</p>}
        </div>
        <div className="flex gap-3">
          {token
            ? <Link to="/dashboard" className="chip chip-pop">Open dashboard</Link>
            : <><Link to="/login" className="chip">Sign in</Link><Link to="/register" className="chip chip-pop">Create account</Link></>}
        </div>
      </div>
    </header>
  )
}
