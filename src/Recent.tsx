import { useState } from 'react'
import { CheckCircle2, ChevronLeft, ChevronRight, Clock3, Search, Star, X } from 'lucide-react'
import { tr } from './language'
import { recentPage, type RecentItem, type Filter } from './recentItems'
import { useStore } from './store'
import { open } from './Lesson'
import { stamp } from './Match'
import './recent.css'

export function Recent({ rows }: { rows: RecentItem[] }) {
  const {
    profile: {
      data: { study },
    },
  } = useStore()
  const [query, search] = useState('')
  const [show, expand] = useState(false)
  const [filter, choose] = useState<Filter>('all')
  const [page, go] = useState(0)
  const { current, pages, total, start, items } = recentPage(rows, query, filter, page)
  const tabs = [
    ['all', tr('全部', 'All')],
    ['active', tr('未完成', 'Unfinished')],
    ['done', tr('已完成', 'Completed')],
  ] as const
  const label = tr('搜索最近学习', 'Search recent lessons')
  return (
    <section className="panel recent">
      <div className="row spread recent-heading">
        <h2>
          <Star />
          {tr('最近学习', 'Recent lessons')}
        </h2>
        {!!rows.length && (
          <button
            aria-label={show ? tr('收起搜索', 'Close search') : label}
            aria-expanded={show}
            onClick={() => {
              expand(!show)
              search('')
              go(0)
            }}
          >
            {show ? <X /> : <Search />}
          </button>
        )}
      </div>
      {!rows.length ? (
        <a href="#home" className="item">
          {tr('开始第一课', 'Start first lesson')}
          <ChevronRight />
        </a>
      ) : (
        <>
          {show && (
            <input
              type="search"
              autoFocus
              className="search"
              aria-label={label}
              placeholder={tr('搜索课程或章节', 'Find a lesson or chapter')}
              value={query}
              onChange={(e) => {
                search(e.target.value)
                go(0)
              }}
            />
          )}
          <div
            className="recent-tabs"
            role="group"
            aria-label={tr('按完成状态筛选', 'Filter by completion')}
          >
            {tabs.map(([k, name]) => (
              <button
                key={k}
                className={filter === k ? 'selected' : ''}
                aria-pressed={filter === k}
                onClick={() => {
                  choose(k)
                  go(0)
                }}
              >
                {name}
              </button>
            ))}
          </div>
          <div className="recent-results">
            {items.map((item) => {
              const status = item.done ? tr('已完成', 'Completed') : tr('未完成', 'Unfinished')
              return (
                <button
                  key={item.id}
                  className="item"
                  onClick={() => {
                    if (item.lesson) open(item.lesson, study)
                    else if (item.href) location.hash = item.href
                  }}
                >
                  <span
                    className={'recent-state' + (item.done ? ' passed' : '')}
                    title={status}
                    role="img"
                    aria-label={status}
                  >
                    {item.done ? <CheckCircle2 /> : <Clock3 />}
                  </span>
                  <span>
                    <b>{item.title}</b>
                    <small>
                      {item.category}
                      <time dateTime={new Date(item.time).toJSON() ?? undefined}>
                        {stamp(item.time)}
                      </time>
                    </small>
                  </span>
                  <ChevronRight className="push" />
                </button>
              )
            })}
            {!items.length && (
              <p className="empty">
                {query.trim()
                  ? tr('没有匹配的记录', 'No matching lessons')
                  : filter === 'done'
                    ? tr('还没有完成的练习', 'No completed exercises yet')
                    : tr('没有未完成的练习', 'No unfinished exercises')}
              </p>
            )}
          </div>
          {total > 0 && (
            <div className="row spread recent-pager">
              <small role="status">
                {start + 1}–{start + items.length} / {total}
              </small>
              {pages > 1 && (
                <div className="row">
                  <button
                    aria-label={tr('上一页', 'Previous page')}
                    disabled={!current}
                    onClick={() => go(current - 1)}
                  >
                    <ChevronLeft />
                  </button>
                  <span>
                    {current + 1} / {pages}
                  </span>
                  <button
                    aria-label={tr('下一页', 'Next page')}
                    disabled={current + 1 >= pages}
                    onClick={() => go(current + 1)}
                  >
                    <ChevronRight />
                  </button>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </section>
  )
}
