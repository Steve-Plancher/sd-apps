import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Sheet } from '@/components/ui/sheet'

export function TaskDelete({ onDelete }: { onDelete: () => void }) {
  const [confirm, setConfirm] = useState(false)
  const close = () => setConfirm(false)

  return (
    <div className="mt-5">
      <Button type="button" variant="outline" size="sm" onClick={() => setConfirm(true)}
        className="w-full bg-surface-1 text-critical hover:text-critical">
        <Trash2 size={16} aria-hidden="true" />
        Delete task
      </Button>

      {confirm && (
        <Sheet title="Delete this task?" onClose={close}>
          <p className="mb-4 text-[15px] text-ink-secondary">Your history keeps the times you finished this task.</p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" onClick={onDelete} className="flex-1 bg-critical text-accent-ink hover:bg-critical hover:text-accent-ink">
              Delete this task
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={close} className="text-ink">
              Cancel
            </Button>
          </div>
        </Sheet>
      )}
    </div>
  )
}
