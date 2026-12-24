export default function PerformancePage() {
  return (
    <section className="page">
      <div className="page-header">
        <h2>Speedup and Efficiency</h2>
      </div>
      <div className="card">
        <p className="muted">
          Benchmark results for 1, 4, and 8 workers (Total time, Speedup S(p), and Efficiency E(p))
          will be charted here using Chart.js.
        </p>
      </div>
    </section>
  );
}
