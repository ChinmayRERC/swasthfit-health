
interface Props {
  title: string
  description: string
}

export default function PlaceholderPage({
  title,
  description,
}: Props) {
  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <p className="eyebrow">SWASTHFIT</p>
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
      </div>

      <section className="activity-card">
        <h2>Coming soon</h2>
        <p>
          This feature will be implemented in the next
          development stage.
        </p>
      </section>
    </div>
  )
}
