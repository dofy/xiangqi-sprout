import { DatabaseSync } from 'node:sqlite'
import { readFileSync, readdirSync } from 'node:fs'

// Exercise the actual SQL, including the D1 batch transaction boundary.
export function database() {
  const db = new DatabaseSync(':memory:')
  for (const name of readdirSync('migrations')
    .filter((f) => f.endsWith('.sql'))
    .sort())
    db.exec(readFileSync('migrations/' + name, 'utf8'))
  const binding = {
    prepare(sql: string) {
      const stmt = db.prepare(sql)
      return {
        bind(...values: any[]) {
          return {
            run: () => ({ meta: stmt.run(...values) }),
            first: () => stmt.get(...values),
            all: () => ({ results: stmt.all(...values) }),
          }
        },
      }
    },
    batch(stmts: any[]) {
      db.exec('BEGIN')
      try {
        const results = stmts.map((s) => s.run())
        db.exec('COMMIT')
        return results
      } catch (e) {
        db.exec('ROLLBACK')
        throw e
      }
    },
  }
  return { db, binding }
}
