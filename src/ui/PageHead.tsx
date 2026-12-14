import type { ReactNode } from 'react'

// Every tab opens the same way: what it's for, then the few numbers that answer it at a glance
export function PageHead({ title, children, pills }: { title: string; children: ReactNode; pills?: ReactNode }) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        <p>{children}</p>
      </div>
      {pills && <div className="page-pills">{pills}</div>}
    </div>
  )
}
