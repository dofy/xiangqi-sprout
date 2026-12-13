import { useMemo, useRef, useState } from 'react'
import {
  ChevronUp,
  Copy,
  Download,
  FileText,
  ListOrdered,
  NotebookPen,
  Upload,
  Check,
} from 'lucide-react'
import { Picker } from './ui/SelectField'
import { ActionDialog } from './ui/Actions'
import { tr } from './language'
import { currentNotation, type Notation } from './notation'
import { maxChars, readXiangqi, ScoreError, writeXiangqi, type RecordLine } from './xiangqiScore'
import { readXqf } from './xqf'
import { download } from './store'
import { useNotice } from './useNotice'
import './scoreControls.css'

const formats = (pgn = false) => [
  { value: 'zh', label: tr('中文纵线', 'Chinese'), detail: '炮二平五' },
  { value: 'wxf', label: tr('字母纵线（WXF）', 'WXF letters'), detail: pgn ? 'C2.5' : 'C2=5' },
]

export function NotationPicker() {
  return (
    <div className="notation-picker">
      <b className="row">
        <ListOrdered />
        {tr('记谱方式', 'Move notation')}
      </b>
      <Picker
        label={tr('记谱方式', 'Move notation')}
        preference="notation"
        options={[
          {
            value: 'auto',
            label: tr('跟随界面语言', 'Match interface language'),
            detail: currentExample(),
          },
          ...formats(),
        ]}
      />
    </div>
  )
}
function currentExample() {
  return tr('炮二平五', 'C2=5')
}

export function ScoreExport({
  record,
  position,
  meta,
  className,
}: {
  record: RecordLine
  position: string
  meta?: Parameters<typeof writeXiangqi>[3]
  className?: string
}) {
  const [snapshot, setSnapshot] = useState<Parameters<typeof ExportOptions>[0]>()
  const label = tr('导出棋谱', 'Export game')
  return (
    <>
      <button className={className} onClick={() => setSnapshot({ record, position, meta })}>
        <Download />
        {label}
      </button>
      {snapshot && (
        <ActionDialog title={label} close={() => setSnapshot(undefined)}>
          <ExportOptions {...snapshot} />
        </ActionDialog>
      )}
    </>
  )
}
function ExportOptions({
  record,
  position,
  meta,
}: {
  record: RecordLine
  position: string
  meta?: Parameters<typeof writeXiangqi>[3]
}) {
  const [format, setFormat] = useState<Notation>(currentNotation)
  const [file, choose] = useState(record.moves.length ? 'txt' : 'fen')
  const [copied, mark] = useState('')
  const [error, say] = useNotice()
  const box = useRef<HTMLTextAreaElement>(null)
  const body = useMemo(
    () => (file === 'fen' ? position : writeXiangqi(record, format, file === 'pgn', meta)),
    [file, position, record, format, meta],
  )
  return (
    <div className="stack record-export">
      <div className="record-types">
        {['txt', 'pgn', 'fen'].map((ext) => (
          <button
            key={ext}
            aria-pressed={file === ext}
            onClick={() => {
              choose(ext)
              say()
            }}
          >
            {ext.toUpperCase()}
          </button>
        ))}
      </div>
      {file !== 'fen' && (
        <Picker
          label={tr('导出记谱方式', 'Export notation')}
          options={formats(file === 'pgn')}
          value={format}
          onPick={(v) => setFormat(v as Notation)}
        />
      )}
      <small>
        {file === 'pgn' && format === 'wxf'
          ? tr(
              'PGN 使用常见软件写法 C2.5 H8+7，保留完整主线和起始局面。',
              'PGN uses C2.5 H8+7 for compatibility and preserves the main line and starting position.',
            )
          : file === 'fen'
            ? tr('仅导出棋盘当前局面和轮到的一方。', 'Current position and side to move only.')
            : tr(
                '导出完整主线，残局会保留起始 FEN。',
                'Full main line, including the starting FEN for positions.',
              )}
      </small>
      <textarea
        ref={box}
        readOnly
        aria-label={tr('导出预览', 'Export preview')}
        value={body}
        onFocus={(e) => e.target.select()}
      />
      {error && <small>{error}</small>}
      <div className="row">
        <button
          className="secondary"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(body)
              mark(body)
              say()
            } catch {
              box.current?.select()
              say(() => tr('已选中棋谱，请手动复制。', 'Text selected. Copy it manually.'))
            }
          }}
        >
          {copied === body ? <Check /> : <Copy />}
          {copied === body ? tr('已复制', 'Copied') : tr('复制', 'Copy')}
        </button>
        <button className="primary" onClick={() => download('xiangqi-' + Date.now() + '.' + file, body)}>
          <Download />
          {tr('下载', 'Download')}
        </button>
      </div>
    </div>
  )
}

export function ImportRecord({ save }: { save: (record: RecordLine) => void }) {
  const [open, show] = useState(false)
  const [body, write] = useState('')
  const [turn, side] = useState<'w' | 'b'>('w')
  const [error, say] = useNotice()
  const [busy, loading] = useState(false)
  const ref = useRef<HTMLInputElement>(null)
  function report(e: unknown) {
    say(
      e instanceof ScoreError
        ? e.describe
        : () => tr('无法读取，请检查棋谱格式。', 'Cannot read this game. Check the file format.'),
    )
  }
  async function upload(file: File) {
    loading(true)
    say()
    write('')
    try {
      if (file.size > 1048576)
        throw new ScoreError(() => tr('文件不能超过 1 MB。', 'Files must be 1 MB or smaller.'))
      const bytes = new Uint8Array(await file.arrayBuffer())
      if (/\.xqf$/i.test(file.name) || (bytes[0] === 88 && bytes[1] === 81)) {
        write(writeXiangqi(readXqf(bytes), currentNotation(), true))
      } else {
        let text: string
        try {
          text = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
        } catch {
          text = new TextDecoder('gb18030', { fatal: true }).decode(bytes)
        }
        if (text.length > maxChars)
          throw new ScoreError(() =>
            tr('棋谱超过 32,000 字符。', 'Limit the text to 32,000 characters.'),
          )
        write(text)
      }
    } catch (e) {
      report(e)
    } finally {
      loading(false)
    }
  }
  return (
    <>
      <div className="library-actions">
        <button className="secondary" aria-expanded={open} onClick={() => show(!open)}>
          {open ? <ChevronUp /> : <Upload />}
          {open
            ? tr('收起导入面板', 'Close import panel')
            : tr('导入棋谱或残局', 'Import game or position')}
        </button>
        <NotationPicker />
      </div>
      {open && (
        <div className="stack import record-import">
          <div className="row spread">
            <b className="row">
              <NotebookPen />
              {tr('粘贴文本或选择文件', 'Paste text or choose a file')}
            </b>
            <input
              ref={ref}
              type="file"
              hidden
              accept=".fen,.pgn,.txt,.xqf,.dhtmlxq,.ucci"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) void upload(file)
                e.target.value = ''
              }}
            />
            <button className="link" disabled={busy} onClick={() => ref.current?.click()}>
              <Upload />
              {tr('选择文件', 'Choose file')}
            </button>
          </div>
          <textarea
            disabled={busy}
            aria-label={tr('棋谱内容', 'Game record')}
            spellCheck={false}
            placeholder={
              (currentNotation() === 'zh' ? '1. 炮二平五 马8进7' : '1. C2=5 h8+7') +
              '\n\n' +
              tr('也可以粘贴残局 FEN', 'Or paste a position in FEN')
            }
            value={body}
            onChange={(e) => {
              write(e.target.value)
              say()
            }}
          />
          <small>
            {tr(
              '自动识别中文、字母记谱、FEN、象棋 PGN、ICCS、UCCI、东萍和 XQF 文件。每次一局，只保留起始局面和主线，最多 500 手。',
              'Accepts Chinese or WXF moves, FEN, Xiangqi PGN, ICCS, UCCI, DhtmlXQ and XQF files. One game at a time. Only the starting position and up to 500 main-line moves are saved.',
            )}
          </small>
          <div className="record-options">
            <div>
              <b>{tr('局面未注明先行方时', 'If the starting side is missing')}</b>
              <Picker
                label={tr('默认先行方', 'Default starting side')}
                value={turn}
                onPick={(v) => side(v as 'w' | 'b')}
                options={[
                  { value: 'w', label: tr('红方先走', 'Red to move') },
                  { value: 'b', label: tr('黑方先走', 'Black to move') },
                ]}
              />
            </div>
            <button
              className="primary"
              disabled={busy || !body.trim()}
              onClick={() => {
                try {
                  save(readXiangqi(body, turn))
                } catch (e) {
                  report(e)
                }
              }}
            >
              <FileText />
              {tr('保存到我的棋谱', 'Add to my library')}
            </button>
          </div>
          {error && (
            <span role="alert" className="danger">
              {error}
            </span>
          )}
        </div>
      )}
    </>
  )
}
