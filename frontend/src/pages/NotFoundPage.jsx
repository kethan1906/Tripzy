import { Link } from 'react-router-dom'
import PublicHeader from '../components/layout/PublicHeader'

export default function NotFoundPage() {
  return (
    <>
      <PublicHeader />
      <main className="shell py-12">
        <div className="panel mx-auto grid max-w-lg justify-items-start gap-4">
          <h1 className="page-title">Wrong turn</h1>
          <p>There is no page at this address.</p>
          <Link to="/" className="btn btn-primary">Back to the start</Link>
        </div>
      </main>
    </>
  )
}
