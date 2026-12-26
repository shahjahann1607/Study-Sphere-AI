import React from 'react';

export const DashboardSkeleton: React.FC = () => {
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="glass-panel rounded-2xl p-6 lg:col-span-7">
          <div className="skeleton-box h-5 w-40 rounded-lg" />
          <div className="skeleton-box mt-3 h-8 w-3/4 rounded-lg" />
          <div className="mt-5 flex gap-3">
            <div className="skeleton-box h-9 w-28 rounded-xl" />
            <div className="skeleton-box h-9 w-32 rounded-xl" />
            <div className="skeleton-box h-9 w-28 rounded-xl" />
          </div>
        </div>
        <div className="glass-panel rounded-2xl p-6 lg:col-span-5">
          <div className="skeleton-box h-5 w-36 rounded-lg" />
          <div className="skeleton-box mt-4 h-16 w-full rounded-xl" />
          <div className="skeleton-box mt-4 h-3 w-full rounded-full" />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="glass-panel rounded-2xl p-6 lg:col-span-8">
          <div className="skeleton-box h-6 w-48 rounded-lg" />
          <div className="skeleton-box mt-4 h-52 w-full rounded-xl" />
        </div>
        <div className="glass-panel rounded-2xl p-6 lg:col-span-4">
          <div className="skeleton-box h-6 w-36 rounded-lg" />
          <div className="mt-4 space-y-3">
            <div className="skeleton-box h-16 w-full rounded-xl" />
            <div className="skeleton-box h-16 w-full rounded-xl" />
            <div className="skeleton-box h-16 w-full rounded-xl" />
          </div>
        </div>
      </div>
    </div>
  );
};
