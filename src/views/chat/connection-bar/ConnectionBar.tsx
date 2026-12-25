import { type FC, useEffect, useState } from 'react';

import { Conditional } from '@components/utils';

import { useConnectionQuery } from '@hooks/queries';
import { useAppTranslation } from '@hooks/shared';

import { CloudOff, RefreshCw } from 'lucide-react';

/** A blip shorter than this isn't worth mentioning. */
const PATIENCE_MS = 1500;

const ConnectionBar: FC = () => {
  const { t } = useAppTranslation('chat');
  const { data: status } = useConnectionQuery();

  const [shown, setShown] = useState(status);

  useEffect(() => {
    const timer = setTimeout(() => setShown(status), status === 'reconnecting' ? PATIENCE_MS : 0);
    return () => clearTimeout(timer);
  }, [status]);

  return (
    <div role="status" className="shrink-0">
      <Conditional.If condition={shown !== 'online'}>
        <p className="bg-shell text-shell-text type-sm flex items-center justify-center gap-2 px-4 py-2">
          <Conditional>
            <Conditional.If condition={shown === 'offline'}>
              <CloudOff aria-hidden="true" className="size-4" strokeWidth={1.75} />
            </Conditional.If>
            <Conditional.Else>
              <RefreshCw aria-hidden="true" className="size-4" strokeWidth={1.75} />
            </Conditional.Else>
          </Conditional>
          {t(`connection.${shown}`)}
        </p>
      </Conditional.If>
    </div>
  );
};

export default ConnectionBar;
