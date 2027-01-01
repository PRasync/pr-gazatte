/** A page name in two parts, so the shared "line" can be set apart from the word in front of it. */
export default function LineName({ name, lineColor }: { name: string; lineColor?: string }) {
  return (
    <>
      {name.slice(0, -4)}
      <em style={{ fontStyle: 'italic', fontWeight: 600, color: lineColor }}>{name.slice(-4)}</em>
    </>
  )
}
