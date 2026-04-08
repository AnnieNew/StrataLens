'use client'

import { useState } from 'react'
import { useProperties } from '@/hooks/useProperties'
import { useDocuments } from '@/hooks/useDocuments'
import { PropertyCard } from '@/components/property/PropertyCard'
import { CreatePropertyModal } from '@/components/property/CreatePropertyModal'
import { Button } from '@/components/ui/Button'
import { Building2, Plus } from 'lucide-react'
import { getAppState } from '@/lib/storage'

function PropertyCardWrapper({ propertyId }: { propertyId: string }) {
  const { documents } = useDocuments(propertyId)
  const state = getAppState()
  const property = state.properties[propertyId]
  if (!property) return null
  return <PropertyCard property={property} documents={documents} />
}

export default function DashboardPage() {
  const { properties, loading } = useProperties()
  const [showCreate, setShowCreate] = useState(false)

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Properties</h1>
          <p className="text-gray-500 mt-1">Manage and analyze strata documents by property</p>
        </div>
        <Button onClick={() => setShowCreate(true)} className="gap-2">
          <Plus className="w-4 h-4" />
          Add Property
        </Button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-40 bg-gray-200 animate-pulse rounded-xl" />
          ))}
        </div>
      ) : properties.length === 0 ? (
        <div className="text-center py-20">
          <div className="w-16 h-16 bg-blue-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Building2 className="w-8 h-8 text-blue-600" />
          </div>
          <h2 className="text-xl font-semibold text-gray-900 mb-2">No properties yet</h2>
          <p className="text-gray-500 mb-6 max-w-md mx-auto">
            Create your first property to start uploading and analyzing strata documents for your clients.
          </p>
          <Button onClick={() => setShowCreate(true)} size="lg">
            <Plus className="w-5 h-5" />
            Add Your First Property
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {properties.map((p) => (
            <PropertyCardWrapper key={p.id} propertyId={p.id} />
          ))}
        </div>
      )}

      <CreatePropertyModal open={showCreate} onClose={() => setShowCreate(false)} />
    </div>
  )
}
