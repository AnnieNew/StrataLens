'use client'

import { useParams, useRouter } from 'next/navigation'
import { useState } from 'react'
import { useProperty } from '@/hooks/useProperties'
import { useDocuments } from '@/hooks/useDocuments'
import { DocumentList } from '@/components/documents/DocumentList'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { deleteProperty, updateProperty, updateDocument } from '@/lib/storage'
import { useToast } from '@/components/ui/Toast'
import Link from 'next/link'
import {
  ChevronLeft,
  Upload,
  BarChart2,
  MapPin,
  Trash2,
  Pencil,
} from 'lucide-react'

export default function PropertyDetailPage() {
  const params = useParams()
  const propertyId = params.propertyId as string
  const { property } = useProperty(propertyId)
  const { documents, removeDocument } = useDocuments(propertyId)
  const { toast } = useToast()
  const router = useRouter()

  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [showEdit, setShowEdit] = useState(false)
  const [editName, setEditName] = useState('')
  const [editAddress, setEditAddress] = useState('')

  if (!property) {
    return (
      <div className="text-center py-20">
        <p className="text-gray-500">Property not found.</p>
        <Link href="/" className="text-blue-600 hover:underline text-sm mt-2 block">
          Back to dashboard
        </Link>
      </div>
    )
  }

  const completedDocs = documents.filter((d) => d.status === 'complete' && d.analysis)
  const avgScore =
    completedDocs.length > 0
      ? Math.round(
          completedDocs.reduce((sum, d) => sum + (d.analysis?.healthScore ?? 0), 0) /
            completedDocs.length
        )
      : null

  const scoreColor =
    avgScore === null
      ? 'text-gray-400'
      : avgScore >= 70
      ? 'text-green-600'
      : avgScore >= 50
      ? 'text-yellow-600'
      : avgScore >= 30
      ? 'text-orange-600'
      : 'text-red-600'

  const handleResetDocument = (id: string) => {
    updateDocument(id, {
      status: 'error',
      errorMessage: 'Analysis cancelled. Delete and re-upload to retry.',
    })
    toast('success', 'Document reset')
  }

  const handleDelete = () => {
    deleteProperty(propertyId)
    toast('success', `"${property.name}" deleted`)
    router.push('/')
  }

  const handleEdit = (e: React.FormEvent) => {
    e.preventDefault()
    updateProperty(propertyId, {
      name: editName.trim(),
      address: editAddress.trim() || undefined,
    })
    toast('success', 'Property updated')
    setShowEdit(false)
  }

  const openEdit = () => {
    setEditName(property.name)
    setEditAddress(property.address ?? '')
    setShowEdit(true)
  }

  return (
    <div>
      {/* Breadcrumb */}
      <Link
        href="/"
        className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700 mb-6 no-print"
      >
        <ChevronLeft className="w-4 h-4" />
        All Properties
      </Link>

      {/* Property Header */}
      <div className="flex items-start justify-between gap-4 mb-8">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-gray-900 truncate">{property.name}</h1>
          {property.address && (
            <p className="flex items-center gap-1 text-gray-500 mt-1">
              <MapPin className="w-4 h-4 shrink-0" />
              {property.address}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0 no-print">
          <button
            onClick={openEdit}
            className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
            title="Edit property"
          >
            <Pencil className="w-4 h-4" />
          </button>
          <button
            onClick={() => setShowDeleteConfirm(true)}
            className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
            title="Delete property"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Stats bar */}
      {(completedDocs.length > 0 || documents.length > 0) && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <div className="text-2xl font-bold text-gray-900">{documents.length}</div>
            <div className="text-sm text-gray-500 mt-0.5">Total Documents</div>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <div className="text-2xl font-bold text-gray-900">{completedDocs.length}</div>
            <div className="text-sm text-gray-500 mt-0.5">Analyzed</div>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <div className={`text-2xl font-bold ${scoreColor}`}>
              {avgScore !== null ? avgScore : '—'}
            </div>
            <div className="text-sm text-gray-500 mt-0.5">Avg Health Score</div>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <div className="text-2xl font-bold text-orange-600">
              {completedDocs.reduce(
                (sum, d) =>
                  sum +
                  (d.analysis?.riskFlags.filter(
                    (f) => f.severity === 'critical' || f.severity === 'high'
                  ).length ?? 0),
                0
              )}
            </div>
            <div className="text-sm text-gray-500 mt-0.5">High/Critical Risks</div>
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center gap-3 mb-6 no-print">
        <Link href={`/properties/${propertyId}/upload`}>
          <Button>
            <Upload className="w-4 h-4" />
            Upload Documents
          </Button>
        </Link>
        {completedDocs.length > 0 && (
          <Link href={`/properties/${propertyId}/report`}>
            <Button variant="secondary">
              <BarChart2 className="w-4 h-4" />
              View Report
            </Button>
          </Link>
        )}
      </div>

      {/* Documents */}
      <div>
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Documents</h2>
        <DocumentList
          documents={documents}
          onDeleteDocument={removeDocument}
          onResetDocument={handleResetDocument}
        />
      </div>

      {/* Delete confirmation modal */}
      <Modal
        open={showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(false)}
        title="Delete Property"
      >
        <p className="text-gray-600 mb-4">
          Are you sure you want to delete <strong>{property.name}</strong>? This will permanently
          delete all {documents.length} document{documents.length !== 1 ? 's' : ''} and their
          analyses. This cannot be undone.
        </p>
        <div className="flex gap-2">
          <Button
            variant="secondary"
            onClick={() => setShowDeleteConfirm(false)}
            className="flex-1"
          >
            Cancel
          </Button>
          <Button variant="danger" onClick={handleDelete} className="flex-1">
            Delete Property
          </Button>
        </div>
      </Modal>

      {/* Edit modal */}
      <Modal open={showEdit} onClose={() => setShowEdit(false)} title="Edit Property">
        <form onSubmit={handleEdit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Property Name</label>
            <input
              type="text"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Address</label>
            <input
              type="text"
              value={editAddress}
              onChange={(e) => setEditAddress(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div className="flex gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setShowEdit(false)} className="flex-1">
              Cancel
            </Button>
            <Button type="submit" className="flex-1">
              Save Changes
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
