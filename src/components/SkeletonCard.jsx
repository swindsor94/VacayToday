export function SkeletonCard() {
  return (
    <div className="card skeleton">
      <div className="skeleton-photo shimmer" />
      <div className="card-body">
        <div className="skeleton-line lg shimmer" />
        <div className="skeleton-line md shimmer" />
        <div className="skeleton-line sm shimmer" />
        <div className="skeleton-line sm shimmer" />
      </div>
    </div>
  );
}

export function SkeletonGrid({ count = 6 }) {
  return (
    <div className="card-grid">
      {Array.from({ length: count }).map((_, i) => <SkeletonCard key={i} />)}
    </div>
  );
}
