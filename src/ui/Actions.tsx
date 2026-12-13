import { useLayoutEffect, useId, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { CircleAlert, Link2, X } from 'lucide-react'
import { tr } from '../language'

export function ActionDialog({
  title,
  close,
  children,
}: {
  title: string
  close: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return createPortal(
    <dialog
      ref={ref}
      className="action-dialog"
      aria-labelledby={id}
      onCancel={event => {
        event.stopPropagation()
        close()
      }}
      onClick={(event) => {
        if (event.target === ref.current) close()
      }}
    >
      <div className="modal stack">
        <div className="row spread">
          <h2 id={id}>{title}</h2>
          <button type="button" aria-label={tr('关闭', 'Close')} onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>,
    document.body,
  )
}

export function ConfirmButton({
  className,
  disabled,
  label,
  message,
  onConfirm,
  children,
}: {
  className?: string
  disabled?: boolean
  label: string
  message: string
  onConfirm: () => void
  children?: ReactNode
}) {
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)
  return (
    <>
      <button
        className={className}
        type="button"
        disabled={disabled}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        {children}
        {label}
      </button>
      {open && (
        <ActionDialog title={label} close={close}>
          <div className="action-message">
            <CircleAlert aria-hidden="true" />
            <p>{message}</p>
          </div>
          <div className="row action-buttons">
            <button type="button" className="secondary" onClick={close}>
              {tr('取消', 'Cancel')}
            </button>
            <button
              type="button"
              className="confirm-action"
              disabled={disabled}
              onClick={() => {
                close()
                onConfirm()
              }}
            >
              {children}
              {label}
            </button>
          </div>
        </ActionDialog>
      )}
    </>
  )
}

// Clipboard access can be denied in embedded browsers. Keep the link selectable in the app.
export function ShareButton({
  className,
  label,
  copied,
  title,
  link,
  children,
}: {
  className: string
  label: string
  copied: string
  title: string
  link: string
  children: ReactNode
}) {
  const [state, set] = useState<'ready' | 'copied' | 'manual'>('ready')
  async function copy() {
    try {
      await navigator.clipboard.writeText(link)
      set('copied')
    } catch {
      set('manual')
    }
  }
  return (
    <>
      <button type="button" className={className} onClick={copy}>
        {children}
        {state === 'copied' ? copied : label}
      </button>
      {state === 'manual' && (
        <ActionDialog title={title} close={() => set('ready')}>
          <div className="action-message">
            <Link2 aria-hidden="true" />
            <p>{tr('请选中下方链接，手动复制。', 'Select the link below and copy it manually.')}</p>
          </div>
          <input
            readOnly
            value={link}
            aria-label={title}
            onFocus={(e) => e.target.select()}
            onClick={(e) => e.currentTarget.select()}
          />
          <button type="button" className="primary" onClick={() => set('ready')}>
            {tr('完成', 'Done')}
          </button>
        </ActionDialog>
      )}
    </>
  )
}
