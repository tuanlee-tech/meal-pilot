import React, { useEffect, useState } from 'react';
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
  const [avatarFailed, setAvatarFailed] = useState(false);

  useEffect(() => {
    setAvatarFailed(false);
  }, [avatarUrl]);

  const initial = getContributorInitial(displayName);
  const showAvatar = Boolean(avatarUrl) && !avatarFailed;
  return (
    <span className="fm-contributor-byline">
      {showAvatar ? (
        <img
          src={avatarUrl}
          alt={displayName}
          className="fm-contributor-avatar"
          width={16}
          height={16}
          referrerPolicy="no-referrer"
          onError={() => setAvatarFailed(true)}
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
