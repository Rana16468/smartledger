import { ReactNode } from 'react'
import { X } from 'lucide-react'
export default function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/40 p-4" onClick={onClose}><div className="card max-h-[calc(100vh-2rem)] w-full max-w-md overflow-y-auto" onClick={e => e.stopPropagation()}>
    <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-bold">{title}</h2><button onClick={onClose} aria-label="Close"><X size={18} /></button></div>{children}</div></div>
}
