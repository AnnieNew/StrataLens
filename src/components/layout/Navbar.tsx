import Link from 'next/link'
import { Building2 } from 'lucide-react'

export function Navbar() {
  return (
    <header className="bg-white border-b border-gray-200 sticky top-0 z-40 no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center h-16">
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center group-hover:bg-blue-700 transition-colors">
              <Building2 className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold text-gray-900 text-lg tracking-tight">StrataLens</span>
          </Link>
          <div className="ml-3 text-gray-300 text-sm hidden sm:block">|</div>
          <p className="ml-3 text-gray-500 text-sm hidden sm:block">
            Strata Document Analysis for Realtors
          </p>
        </div>
      </div>
    </header>
  )
}
