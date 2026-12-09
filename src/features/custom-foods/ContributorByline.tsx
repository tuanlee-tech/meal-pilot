import React from 'react';
import { getContributorInitial } from '../../core/community-catalog';

interface ContributorBylineProps {
  displayName: string;
  avatarUrl?: string;
  prefix?: string;
}

export function ContributorByline({
  displayName,
  avatarUrl,
  prefix = 'bởi',
}: ContributorBylineProps) {
  const initial = getContributorInitial(displayName);
  return (
    <span className="fm-contributor-byline">
      {avatarUrl ? (
        <img
          src={avatarUrl}
          alt={displayName}
          className="fm-contributor-avatar"
          width={16}
          height={16}
          referrerPolicy="no-referrer"
        />
      ) : (
        <span className="fm-contributor-initial" aria-hidden="true">
          {initial}
        </span>
      )}
      <span className="fm-contributor-name">
        {prefix} {displayName}
      </span>
    </span>
  );
}
