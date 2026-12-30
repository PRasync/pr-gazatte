/** Fig. 1: every service on the VM, drawn as the hardware it does not need. */
export default function ServerRack({ services }: { services: { name: string; url: string }[] }) {
  return (
    <figure className="rack-fig">
      <div className="rack">
        <div className="rack-unit rack-head"><span>OCI Singapore</span><span>4 cores · 24 GB</span></div>
        <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          {services.map((s, i) => (
            <li key={s.name} className="rack-unit">
              <span className="rack-num" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
              <span className="rack-name">{s.name}</span>
              <span className={`rack-face rack-face-${i % 3}`} aria-hidden="true" />
              <span className="rack-led" aria-hidden="true" /><span className="rack-led rack-led-dim" aria-hidden="true" />
            </li>
          ))}
        </ul>
        <div className="rack-unit rack-blank" aria-hidden="true"><span>Room for one more bad idea</span></div>
      </div>
      <div className="rack-dim" aria-hidden="true"><span>{services.length} services, 1 machine</span></div>
      <figcaption>Fig. 1. One virtual machine, drawn as the rack it never needed.</figcaption>
    </figure>
  )
}
