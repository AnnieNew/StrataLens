'use client'

import { useState } from 'react'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { useProperties } from '@/hooks/useProperties'
import { useToast } from '@/components/ui/Toast'
import { useRouter } from 'next/navigation'

interface CreatePropertyModalProps {
  open: boolean
  onClose: () => void
}

export function CreatePropertyModal({ open, onClose }: CreatePropertyModalProps) {
  const [name, setName] = useState('')
  const [address, setAddress] = useState('')
  const { addProperty } = useProperties()
  const { toast } = useToast()
  const router = useRouter()

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    const property = addProperty({ name: name.trim(), address: address.trim() || undefined })
    toast('success', `Property "${property.name}" created`)
    setName('')
    setAddress('')
    onClose()
    router.push(`/properties/${property.id}`)
  }

  return (
    <Modal open={open} onClose={onClose} title="Add New Property">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Property Name <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Harbour View Strata — Unit 304"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            autoFocus
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Address</label>
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="e.g., 123 Main St, Vancouver, BC"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div className="flex gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose} className="flex-1">
            Cancel
          </Button>
          <Button type="submit" className="flex-1" disabled={!name.trim()}>
            Create Property
          </Button>
        </div>
      </form>
    </Modal>
  )
}
