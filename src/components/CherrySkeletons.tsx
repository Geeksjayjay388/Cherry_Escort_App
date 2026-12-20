import React from 'react';

export function ProviderCardSkeleton({ layout = 'grid' }: { layout?: 'grid' | 'list' }) {
  if (layout === 'list') {
    return (
      <div
        aria-hidden="true"
        className="bg-white border border-[#EDE3E7] rounded-[24px] overflow-hidden flex flex-col sm:flex-row animate-pulse"
      >
        <div className="sm:w-60 aspect-[4/3.2] sm:aspect-auto bg-[#F2E9ED] shrink-0" />
        <div className="flex-1 p-5 sm:p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-2 flex-1">
              <div className="h-5 w-44 rounded-lg bg-[#EDE2E7]" />
              <div className="h-3.5 w-32 rounded-md bg-[#F4ECF0]" />
            </div>
            <div className="h-9 w-9 rounded-full bg-[#F4ECF0]" />
          </div>
          <div className="space-y-2">
            <div className="h-3.5 w-full rounded-md bg-[#F4ECF0]" />
            <div className="h-3.5 w-4/5 rounded-md bg-[#F4ECF0]" />
          </div>
          <div className="flex items-center justify-between pt-3.5 border-t border-[#F2EAEF]">
            <div className="h-3.5 w-36 rounded-md bg-[#F4ECF0]" />
            <div className="flex gap-2">
              <div className="h-10 w-24 rounded-[13px] bg-[#F4ECF0]" />
              <div className="h-10 w-24 rounded-[13px] bg-[#EAE1E5]" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className="bg-white border border-[#EDE3E7] rounded-[24px] overflow-hidden flex flex-col animate-pulse"
    >
      <div className="aspect-[4/4.6] bg-[#F2E9ED]" />
      <div className="p-3 sm:p-4 space-y-3">
        <div className="space-y-2">
          <div className="h-4 w-3/4 rounded-md bg-[#EDE2E7]" />
          <div className="h-3 w-full rounded-md bg-[#F4ECF0]" />
          <div className="h-3 w-2/3 rounded-md bg-[#F4ECF0]" />
        </div>
        <div className="flex items-center gap-2 pt-2.5 border-t border-[#F3EBEE]">
          <div className="h-9 sm:h-10 flex-1 rounded-[13px] bg-[#F4ECF0]" />
          <div className="h-9 sm:h-10 flex-1 rounded-[13px] bg-[#EAE1E5]" />
        </div>
      </div>
    </div>
  );
}

export function ProviderFeedSkeleton({
  layout = 'grid',
  count = 4,
}: {
  layout?: 'grid' | 'list';
  count?: number;
}) {
  if (layout === 'list') {
    return (
      <div className="space-y-4">
        {Array.from({ length: count }).map((_, idx) => (
          <ProviderCardSkeleton key={idx} layout="list" />
        ))}
      </div>
    );
  }
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5 lg:gap-4">
      {Array.from({ length: count }).map((_, idx) => (
        <ProviderCardSkeleton key={idx} layout="grid" />
      ))}
    </div>
  );
}

export function BookingListSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="space-y-3.5" aria-hidden="true">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="bg-white border border-[#EDE3E7] rounded-[22px] p-5 space-y-4 animate-pulse"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-[#F2E9ED]" />
              <div className="space-y-2">
                <div className="h-4 w-36 rounded-md bg-[#EDE2E7]" />
                <div className="h-3 w-28 rounded-md bg-[#F4ECF0]" />
              </div>
            </div>
            <div className="h-6 w-20 rounded-full bg-[#F4ECF0]" />
          </div>
          <div className="flex items-center justify-between pt-3 border-t border-[#F4ECF0]">
            <div className="h-3.5 w-32 rounded-md bg-[#F4ECF0]" />
            <div className="h-9 w-24 rounded-xl bg-[#EAE1E5]" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ConversationListSkeleton({ count = 5 }: { count?: number }) {
  return (
    <div className="divide-y divide-[#F3EAEE]" aria-hidden="true">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="px-4 py-3.5 flex items-center gap-3 animate-pulse">
          <div className="w-11 h-11 rounded-full bg-[#F2E9ED] shrink-0" />
          <div className="flex-1 min-w-0 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="h-3.5 w-28 rounded-md bg-[#EDE2E7]" />
              <div className="h-3 w-10 rounded-md bg-[#F4ECF0]" />
            </div>
            <div className="h-3 w-4/5 rounded-md bg-[#F4ECF0]" />
          </div>
        </div>
      ))}
    </div>
  );
}
