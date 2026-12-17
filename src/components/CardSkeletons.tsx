/** Grey placeholder cards shown while posts load, in the same grid as the real cards. */
export default function CardSkeletons({ count = 6 }: { count?: number }) {
  return <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3" role="status" aria-label="Loading stories">
    {Array.from({ length: count }, (_, index) => <div key={index} className="story-card skeleton-card" aria-hidden="true">
      <div className="skeleton h-52 rounded-none" />
      <div className="space-y-3 p-5">
        <div className="skeleton h-3 w-1/3" />
        <div className="skeleton h-5 w-5/6" />
        <div className="skeleton h-3 w-full" />
        <div className="skeleton h-3 w-4/6" />
      </div>
    </div>)}
  </div>;
}
